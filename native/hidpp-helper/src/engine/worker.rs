//! One thread per device. It owns the device's handle, so a slow or sleeping device holds up only itself.

use super::apply::{enforce_buttons, write_settings};
use super::retry::Retry;
use super::*;
use std::sync::mpsc::{Receiver as Inbox, RecvTimeoutError};

/// How long a worker rests with a device whose reports wake it, and with one that cannot be watched.
const WATCHED: Duration = Duration::from_millis(100);
const UNWATCHED: Duration = Duration::from_millis(8);
const WATCH_AGAIN: Duration = Duration::from_secs(2);

/// What a worker is asked to do. A `serial` of 0 wants no answer.
pub enum Command {
    Configure(Arc<Config>),
    Backlight(u64, BacklightPatch),
    StepBacklight(i8),
    DisabledKeys(u64, Vec<String>),
    KeyboardOption(u64, Option<bool>, Option<bool>),
    ToggleSmartShift,
    ResetMouse(u64, u16, SmartShift),
    ChangeHost(u64, u8),
    Unpair(u64),
    Refresh(bool),
    /// The device has sent something.
    Wake,
    /// The device is now reached another way: leave without writing to it.
    Abandon,
    Stop,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Failure {
    /// The device did not answer at all.
    Unreachable,
    Error(String),
}

pub enum FromDevice {
    State(Box<DeviceState>),
    Event(HidppEvent),
    Done {
        serial: u64,
        result: Result<(), Failure>,
    },
    /// The node has gone.
    Closed,
    /// Nothing comes through the handle any more. The thread has left it.
    Stuck,
}

/// What the engine needs to know of a device without asking it.
#[derive(Clone, PartialEq)]
pub struct DeviceState {
    pub report: DeviceReport,
    pub path: String,
    pub dev_idx: u8,
    pub product_ids: Vec<u16>,
    pub has_smart_shift: bool,
    pub has_backlight: bool,
    pub can_disable_keys: bool,
    /// Something has come from the device since it was opened.
    pub answering: bool,
    /// A setting could not be written, after every retry.
    pub failing: bool,
}

impl DeviceState {
    pub fn of(client: &HidppClient) -> Self {
        DeviceState {
            report: DeviceReport {
                id: client.unit_id.clone(),
                connection: client.connection,
                online: client.online,
                name: client.name.clone(),
                kind: if client.is_mouse() { "mouse" } else { "keyboard" },
                battery: client.battery.clone(),
                keyboard: client.keyboard.clone(),
                host: client.host,
            },
            path: client.path.clone(),
            dev_idx: client.dev_idx,
            product_ids: client.product_ids.clone(),
            has_smart_shift: client.has_smart_shift(),
            has_backlight: client.has_backlight(),
            can_disable_keys: client.disable_idx.is_some(),
            answering: client.heard_since_open,
            failing: false,
        }
    }

    pub fn is_mouse(&self) -> bool {
        self.report.kind == "mouse"
    }
}

struct Worker {
    key: u64,
    client: HidppClient,
    config: Arc<Config>,
    events: Sender<Message>,
    inbox: Sender<Command>,
    watcher: Option<Watcher>,
    woken: Arc<AtomicBool>,
    watch_tried: Option<Instant>,
    told: Option<DeviceState>,
    last_status: Instant,
    retry: Retry,
    retry_at: Option<Instant>,
    last_away_ask: Instant,
}

/// Starts the thread for a device. `done` is dropped when it has left.
pub(super) fn spawn(
    key: u64,
    client: HidppClient,
    config: Arc<Config>,
    events: Sender<Message>,
    done: Sender<()>,
) -> std::io::Result<Sender<Command>> {
    let (tell, inbox) = channel();
    let mut worker = Worker {
        key,
        client,
        config,
        events,
        inbox: tell.clone(),
        watcher: None,
        woken: Arc::default(),
        watch_tried: None,
        told: None,
        last_status: Instant::now(),
        retry: Retry::default(),
        retry_at: None,
        last_away_ask: Instant::now(),
    };
    std::thread::Builder::new().name("device".into()).spawn(move || {
        worker.run(&inbox);
        // Gives the buttons back before saying it has left.
        drop(worker);
        drop(done);
    })?;
    Ok(tell)
}

impl Worker {
    fn send(&self, from: FromDevice) {
        let _ = self.events.send(Message::Device(self.key, Box::new(from)));
    }

    fn publish(&mut self) {
        let mut now = DeviceState::of(&self.client);
        now.failing = self.retry.gave_up();
        if self.told.as_ref() != Some(&now) {
            self.told = Some(now.clone());
            self.send(FromDevice::State(Box::new(now)));
        }
    }

    fn done(&mut self, serial: u64, result: Result<(), Failure>) {
        // After the state, so that whoever asked sees what the device now has.
        self.publish();
        if serial != 0 {
            self.send(FromDevice::Done { serial, result });
        }
    }

    fn watch(&mut self) {
        if self.watcher.as_ref().is_some_and(Watcher::alive) {
            return;
        }
        if self.watch_tried.is_some_and(|t| t.elapsed() < WATCH_AGAIN) {
            return;
        }
        self.watch_tried = Some(Instant::now());
        let Ok(api) = crate::hid::api() else { return };
        let (inbox, woken) = (self.inbox.clone(), self.woken.clone());
        match Watcher::start(&api, &self.client.path, woken, move || {
            let _ = inbox.send(Command::Wake);
        }) {
            Ok(watcher) => self.watcher = Some(watcher),
            Err(e) => log::debug!("[engine] cannot watch {}: {e}", self.client.path),
        }
    }

    fn run(&mut self, inbox: &Inbox<Command>) {
        self.publish();
        // One known from before has been shown first, and is only now asked how it is.
        let restored = std::mem::take(&mut self.client.restored);
        if restored {
            // The charge is what is waited for on screen, so it is read ahead of everything else.
            self.client.battery = self.client.read_battery();
            self.publish();
        }
        self.write(None);
        if restored {
            self.client.ask_status();
            // The channels take a dozen requests and do not change by going away.
            self.client.refresh_keyboard_parts(false);
        }
        loop {
            self.watch();
            self.publish();
            let watched = self.watcher.as_ref().is_some_and(Watcher::alive);
            let first = match inbox.recv_timeout(if watched { WATCHED } else { UNWATCHED }) {
                Ok(command) => Some(command),
                Err(RecvTimeoutError::Timeout) => None,
                Err(RecvTimeoutError::Disconnected) => return,
            };
            let batch: Vec<Command> = first.into_iter().chain(inbox.try_iter()).collect();
            self.woken.store(false, Ordering::SeqCst);
            if !self.handle(batch) {
                return;
            }
            for event in self.client.poll_events() {
                self.on_event(event);
            }
            self.client.settle_link();
            if !self.client.is_connected() {
                self.publish();
                self.send(FromDevice::Closed);
                return;
            }
            if !self.timers() {
                return;
            }
        }
    }

    /// Writes the settings, and notes when to try again if something did not take.
    fn write(&mut self, old: Option<&Config>) {
        let failed = write_settings(&mut self.client, &self.config, old);
        self.retry_at = if failed { self.retry.next().map(|wait| Instant::now() + wait) } else { None };
        if !failed && self.client.reachable() {
            self.retry = Retry::default();
        }
    }

    /// False when the worker is to leave.
    fn timers(&mut self) -> bool {
        if self.retry_at.is_some_and(|at| Instant::now() >= at) {
            self.write(None);
        }
        if self.last_status.elapsed() >= STATUS_EVERY {
            self.last_status = Instant::now();
            // Only one that answered last time: a sleeping one would hold this thread up.
            if self.client.unanswered == 0 {
                enforce_buttons(&mut self.client, &self.config);
            }
            self.client.ask_status();
            if self.client.stuck() {
                log::warn!("[engine] {} no longer answers; opening it again", self.client.name);
                // Nothing written now would arrive.
                self.client.forget_diversions();
                self.client.device = None;
                self.send(FromDevice::Stuck);
                return false;
            }
        }
        // One that is still listed while away answers as soon as it is back.
        if !cfg!(target_os = "linux") && !self.client.online && self.last_away_ask.elapsed() >= AWAY_EVERY {
            self.last_away_ask = Instant::now();
            self.client.ask_status();
        }
        true
    }

    fn on_event(&mut self, event: HidppEvent) {
        match event {
            HidppEvent::Reconnected => {
                // The device has forgotten them, so they must be written again.
                self.client.forget_diversions();
                self.retry = Retry::default();
                self.write(None);
                self.client.refresh_keyboard();
                // Its battery was dropped when it went.
                self.client.ask_status();
                self.send(FromDevice::Event(HidppEvent::Reconnected));
            }
            HidppEvent::BacklightChanged => self.client.refresh_keyboard(),
            HidppEvent::Battery(reading) => self.client.battery = Some(reading),
            other => self.send(FromDevice::Event(other)),
        }
    }

    /// False when the worker is to leave. Changes that waited are written once, as the last leaves things.
    fn handle(&mut self, batch: Vec<Command>) -> bool {
        let mut config = None;
        let mut patch = BacklightPatch::default();
        let mut backlight = Vec::new();
        let mut hosts = None;
        let mut rest = Vec::new();
        for command in batch {
            match command {
                Command::Stop => return false,
                Command::Abandon => {
                    self.client.forget_diversions();
                    self.client.device = None;
                    return false;
                }
                Command::Wake => {}
                Command::Configure(new) => config = Some(new),
                Command::Backlight(serial, later) => {
                    patch.merge(later);
                    backlight.push(serial);
                }
                Command::Refresh(wanted) => hosts = Some(wanted || hosts == Some(true)),
                other => rest.push(other),
            }
        }
        if let Some(new) = config {
            let old = std::mem::replace(&mut self.config, new);
            self.retry = Retry::default();
            self.write(Some(&old));
        }
        if !backlight.is_empty() {
            let result = self.write_backlight(&patch);
            for serial in backlight {
                self.done(serial, result.clone());
            }
        }
        for command in rest {
            match command {
                Command::DisabledKeys(serial, keys) => {
                    let result = self.set_disabled(keys);
                    self.done(serial, result);
                }
                Command::KeyboardOption(serial, fn_keys, layout) => {
                    let result = self.set_option(fn_keys, layout);
                    self.done(serial, result);
                }
                Command::StepBacklight(step) => self.step_backlight(step),
                Command::ToggleSmartShift => self.toggle_smart_shift(),
                Command::ResetMouse(serial, dpi, smart_shift) => {
                    let result = self.reset_mouse(dpi, smart_shift);
                    self.done(serial, result);
                }
                Command::ChangeHost(serial, host) => {
                    let result = self.change_host(host);
                    self.done(serial, result);
                }
                Command::Unpair(serial) => {
                    let result = self.client.unpair().map_err(|e| Failure::Error(e.to_string()));
                    let gone = result.is_ok();
                    if gone {
                        log::info!("[engine] unpaired {}", self.client.name);
                        // There is nothing left to give the buttons back to.
                        self.client.forget_diversions();
                        self.client.device = None;
                    }
                    self.done(serial, result);
                    if gone {
                        return false;
                    }
                }
                _ => {}
            }
        }
        // Reading comes after writing, so that it never holds a change up.
        if let Some(wanted) = hosts {
            self.refresh(wanted);
        }
        true
    }

    fn write_backlight(&mut self, patch: &BacklightPatch) -> Result<(), Failure> {
        match self.client.write_backlight(patch) {
            Ok(now) => {
                if let Some(state) = &mut self.client.keyboard {
                    state.backlight = Some(now);
                }
                Ok(())
            }
            Err(e) => {
                log::warn!("[engine] backlight: {e}");
                Err(Failure::Error(e.to_string()))
            }
        }
    }

    fn step_backlight(&mut self, step: i8) {
        let Some(now) = self.client.keyboard.as_ref().and_then(|k| k.backlight.as_ref()) else { return };
        let level = now.level.saturating_add_signed(step).min(now.levels.saturating_sub(1));
        let _ = self.write_backlight(&BacklightPatch { level: Some(level), ..Default::default() });
    }

    fn set_disabled(&mut self, keys: Vec<String>) -> Result<(), Failure> {
        match self.client.set_disabled_keys(&keys) {
            Ok(off) => {
                if let Some(state) = &mut self.client.keyboard {
                    state.disabled = Some(off);
                }
                Arc::make_mut(&mut self.config).keyboard.disabled = Some(keys);
                Ok(())
            }
            Err(e) => {
                log::warn!("[engine] disabled keys: {e}");
                Err(Failure::Error(e.to_string()))
            }
        }
    }

    fn set_option(&mut self, standard_f_keys: Option<bool>, os_layout: Option<bool>) -> Result<(), Failure> {
        let client = &mut self.client;
        let fn_keys = standard_f_keys.map(|on| client.set_standard_f_keys(on)).transpose();
        let layout = os_layout.map(|on| client.set_os_layout(on)).transpose();
        if let (Some(state), Ok(now)) = (&mut client.keyboard, &fn_keys) {
            state.standard_f_keys = now.or(state.standard_f_keys);
        }
        if let (Some(state), Ok(now)) = (&mut client.keyboard, &layout) {
            state.os_layout = now.or(state.os_layout);
        }
        fn_keys.and(layout).map(drop).map_err(|e| {
            log::warn!("[engine] keyboard option: {e}");
            Failure::Error(e.to_string())
        })
    }

    fn toggle_smart_shift(&mut self) {
        if let Some([mode, threshold]) = self.client.read_smart_shift() {
            let next = if mode == 1 { 2 } else { 1 };
            if let Err(e) = self.client.set_smart_shift(next, threshold) {
                log::warn!("[engine] wheel mode: {e}");
            }
        }
    }

    /// Writes a mouse's default pointer speed and wheel behaviour, reads them back, and gives its buttons to it
    /// again. The error names what did not take.
    fn reset_mouse(&mut self, dpi: u16, smart_shift: SmartShift) -> Result<(), Failure> {
        let client = &mut self.client;
        if !client.online {
            return Err(Failure::Error("The mouse is not connected".into()));
        }
        let mut failed = Vec::new();
        if let Err(e) = client.set_dpi(dpi) {
            log::warn!("[engine] reset DPI: {e}");
        }
        if client.read_dpi() != Some(dpi) {
            failed.push("pointer speed");
        }
        if client.has_smart_shift() {
            let wanted = [smart_shift.mode, smart_shift.threshold];
            if let Err(e) = client.set_smart_shift(smart_shift.mode, smart_shift.threshold) {
                log::warn!("[engine] reset SmartShift: {e}");
            }
            if client.read_smart_shift() != Some(wanted) {
                failed.push("scroll wheel");
            }
        }
        if let Err(e) = client.set_diversion(false, false).and_then(|()| client.release_mouse()) {
            log::warn!("[engine] reset buttons: {e}");
            failed.push("buttons");
        }
        // The buttons the settings still take are ours again at once, whether or not new settings follow.
        enforce_buttons(client, &self.config);
        if failed.is_empty() {
            Ok(())
        } else {
            Err(Failure::Error(format!("The mouse did not take the default {}", failed.join(", "))))
        }
    }

    fn change_host(&mut self, host: u8) -> Result<(), Failure> {
        if !self.client.reachable_for_switch() {
            return Err(Failure::Unreachable);
        }
        self.client.change_host(host).map_err(|e| {
            log::warn!("[engine] switch {}: {e}", self.client.name);
            Failure::Error(e.to_string())
        })
    }

    fn refresh(&mut self, hosts: bool) {
        self.client.refresh_keyboard_parts(hosts);
        // A keyboard that lost power has its keys back on; give it the setting again.
        let Some(disabled) = &self.config.keyboard.disabled else { return };
        let client = &mut self.client;
        let Some(state) = &client.keyboard else { return };
        let Some(off) = &state.disabled else { return };
        let wanted = |id: &&str| disabled.iter().any(|d| d == id);
        if state.disableable.iter().any(|id| wanted(id) != off.contains(id)) {
            match client.set_disabled_keys(disabled) {
                Ok(off) => {
                    if let Some(state) = &mut client.keyboard {
                        state.disabled = Some(off);
                    }
                }
                Err(e) => log::warn!("[engine] disabled keys: {e}"),
            }
        }
    }
}
