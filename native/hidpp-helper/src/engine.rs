//! Owns the devices: finds them, applies the configuration and acts on their events.

use crate::actions::{output, Output as Action};
use crate::config::{Binding, Config, SmartShift};
use crate::gesture::{Direction, Gesture};
use crate::hidpp::change_host::Host;
use crate::hidpp::keyboard::{BacklightPatch, KeyboardState, HIDPP_KEYS, SOFTWARE_KEYS};
use crate::hidpp::mouse::button_control;
use crate::hidpp::pairing::{self, Receiver};
use crate::hidpp::receiver::Listener;
use crate::hidpp::{device, BatteryReading, HidppClient, HidppEvent};
use crate::hook::{self, Hook, HookEvent, Rules};
use crate::inject;
use crate::keys::Key;
use crate::watch::Watcher;
use crate::Message;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const SCAN_EVERY: Duration = Duration::from_secs(10);
/// Just after launch a device may still be asleep or coming up, so a scan is followed by another much sooner.
const STARTING: Duration = Duration::from_secs(30);
const STARTING_PAUSE: Duration = Duration::from_secs(1);
/// How often each device is asked for its battery, which also tells whether it is still there.
/// How often the receivers plugged in are counted, so one plugged in or pulled out shows at once.
const RECEIVERS_EVERY: Duration = Duration::from_secs(2);
const STATUS_EVERY: Duration = Duration::from_secs(10);
/// Windows says nothing when a Bluetooth device comes back from another computer, so one that is away is
/// looked for this often.
const AWAY_EVERY: Duration = Duration::from_secs(1);
/// How long the loop rests with devices whose reports wake it, and with one that cannot be watched.
const WATCHED_WAIT: Duration = Duration::from_millis(100);
const POLL_WAIT: Duration = Duration::from_millis(8);
/// How long a tapped key combination stays pressed before its scheduled release.
const TAP_HOLD: Duration = Duration::from_millis(30);

#[derive(Serialize, PartialEq, Clone)]
pub struct DeviceReport {
    pub id: String,
    pub connection: Option<&'static str>,
    pub online: bool,
    pub name: String,
    pub kind: &'static str,
    pub battery: Option<BatteryReading>,
    pub keyboard: Option<KeyboardState>,
    pub host: Option<Host>,
}

/// The device slots already open, which a scan leaves alone.
type Open = Vec<(String, u8)>;

/// Bluetooth and cabled devices found before, by node. Only Windows drops such a node while the device is away.
type Known = Mutex<HashMap<String, device::Profile>>;

/// Probes every node for devices that are not open yet, separate receivers at the same time, and
/// hands each device over as it answers.
fn find(api: &mut hidapi::HidApi, open: &Open, known: &Known, found: impl Fn(HidppClient) + Sync) {
    if let Err(e) = api.refresh_devices() {
        log::warn!("[engine] could not list devices: {e}");
        return;
    }
    let mut interfaces: HashMap<String, Vec<hidapi::DeviceInfo>> = HashMap::new();
    for info in device::hidpp_nodes(api) {
        interfaces.entry(device::interface_of(&info)).or_default().push(info);
    }
    let found = &found;
    std::thread::scope(|scope| {
        for nodes in interfaces.values() {
            scope.spawn(move || {
                let api = match hidapi::HidApi::new() {
                    Ok(api) => api,
                    Err(e) => return log::warn!("[engine] could not open hidapi: {e}"),
                };
                for info in nodes {
                    let path = info.path().to_string_lossy();
                    let skip: Vec<u8> = open.iter().filter(|(p, _)| *p == path).map(|(_, slot)| *slot).collect();
                    let lock = || known.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
                    let before = lock().get(path.as_ref()).cloned();
                    device::open_node(&api, info, &skip, before.as_ref(), |mut client| {
                        crate::timing::mark(format_args!("features read: {}", client.name));
                        // A device known from before is shown first and asked the rest afterwards.
                        if !client.restored {
                            client.battery = client.read_battery();
                            client.refresh_keyboard();
                        }
                        crate::timing::mark(format_args!("state read: {}", client.name));
                        if let Some(profile) = client.profile().filter(|_| cfg!(windows)) {
                            lock().insert(path.to_string(), profile);
                        }
                        found(client);
                    });
                }
            });
        }
    });
}

/// Scanning can wait seconds on a sleeping device, so it has a thread of its own.
fn scanner(events: Sender<Message>) -> anyhow::Result<Sender<Open>> {
    let mut api = hidapi::HidApi::new()?;
    let (ask, asked) = channel::<Open>();
    std::thread::Builder::new().name("scan".into()).spawn(move || {
        let known = Known::default();
        for open in asked {
            crate::timing::mark("scan started");
            find(&mut api, &open, &known, |client| {
                let _ = events.send(Message::Found(Box::new(client)));
            });
            crate::timing::mark("scan finished");
            if events.send(Message::Scanned).is_err() {
                break;
            }
        }
    })?;
    Ok(ask)
}

/// Whether to scan again, going by how long ago the last scan began and ended, and whether a device is away.
fn scan_due(running: Duration, began: Option<Duration>, ended: Option<Duration>, away: bool) -> bool {
    match began {
        None => true,
        Some(_) if away => ended.is_some_and(|t| t >= AWAY_EVERY),
        Some(_) if running < STARTING => ended.is_some_and(|t| t >= STARTING_PAUSE),
        Some(began) => began >= SCAN_EVERY,
    }
}

pub struct Engine {
    scanner: Sender<Open>,
    scanning: bool,
    config: Config,
    clients: Vec<HidppClient>,
    hooks: Vec<Hook>,
    /// Nodes that could not be taken, so each is reported once rather than on every retry.
    refused: HashSet<String>,
    rules: Arc<Mutex<Rules>>,
    /// The same for the keyboard, whose navigation keys can only be remapped this way.
    key_rules: Arc<Mutex<Rules>>,
    output: Option<inject::Output>,
    pointer: Option<inject::Pointer>,
    events: Sender<Message>,
    /// Gesture in progress per physical button.
    gestures: HashMap<&'static str, Gesture>,
    /// Mouse buttons being held down on the virtual device, per physical button.
    pressed: HashMap<&'static str, Key>,
    /// Key combinations pressed by `Action::Keys` awaiting non-blocking release.
    scheduled_releases: Vec<(Instant, Vec<Key>)>,
    last_thumb: Option<Instant>,
    last_scan: Option<Instant>,
    scan_ended: Option<Instant>,
    started: Instant,
    last_hooks: Option<Instant>,
    /// The input nodes as they were when every wanted hook was last in place.
    hooked: Option<hook::NodesStamp>,
    last_status: Instant,
    last_retry: Instant,
    reported: Option<Vec<DeviceReport>>,
    receivers: Option<Vec<Receiver>>,
    last_receivers: Option<Instant>,
    listeners: Vec<Listener>,
    /// One per device node, by path.
    watchers: HashMap<String, Watcher>,
    woken: Arc<AtomicBool>,
    /// A device has come into reach that no scan has seen yet.
    scan_wanted: bool,
    /// The unit ids of the devices found so far, to tell when one of them is away.
    seen: HashSet<String>,
    last_away_ask: Instant,
    /// The button or key that last asked for the Actions Ring.
    pub ring_from: Option<&'static str>,
    /// The button or key holding the pointer effect on screen.
    spotlit: Option<&'static str>,
    /// Presses and releases of it not yet told to the app, in order: one turn of the loop may see both.
    spotlight: Vec<(bool, &'static str)>,
}

/// The evdev code of a button the mouse reports itself; the other two are read over HID++.
fn evdev_code(button: &str) -> Option<u16> {
    match button {
        "middle" => Some(Key::BTN_MIDDLE.0),
        "back" => Some(Key::BTN_SIDE.0),
        "forward" => Some(Key::BTN_EXTRA.0),
        "insert" => Some(Key::KEY_INSERT.0),
        "home" => Some(Key::KEY_HOME.0),
        "page-up" => Some(Key::KEY_PAGEUP.0),
        "end" => Some(Key::KEY_END.0),
        "page-down" => Some(Key::KEY_PAGEDOWN.0),
        _ => None,
    }
}

fn button_of(code: u16) -> Option<&'static str> {
    ["middle", "back", "forward"].into_iter().chain(SOFTWARE_KEYS).find(|b| evdev_code(b) == Some(code))
}

/// The id the engine knows a configured keyboard key by.
fn key_id(name: &str) -> Option<&'static str> {
    HIDPP_KEYS.iter().map(|(id, _)| *id).chain(SOFTWARE_KEYS).find(|id| *id == name)
}

pub fn key_rules_for(config: &Config) -> Rules {
    let taken =
        SOFTWARE_KEYS.iter().filter(|k| config.keyboard.keys.contains_key(**k)).filter_map(|k| evdev_code(k)).collect();
    Rules { taken, ..Rules::default() }
}

pub fn rules_for(config: &Config) -> Rules {
    let m = &config.mouse;
    let mut rules = Rules {
        invert_wheel: m.invert_scroll,
        invert_thumb: m.invert_thumb,
        take_thumb: m.thumbwheel.is_some(),
        ..Rules::default()
    };
    for (button, binding) in &m.buttons {
        if let Some(code) = evdev_code(button) {
            rules.taken.insert(code);
            if matches!(binding, Binding::Gestures { .. }) {
                rules.gestures.insert(code);
            }
        }
    }
    rules
}

impl Engine {
    pub fn new(events: Sender<Message>) -> anyhow::Result<Self> {
        Ok(Engine {
            scanner: scanner(events.clone())?,
            scanning: false,
            config: Config::default(),
            clients: Vec::new(),
            hooks: Vec::new(),
            refused: HashSet::new(),
            rules: Arc::default(),
            key_rules: Arc::default(),
            output: None,
            pointer: None,
            events,
            gestures: HashMap::new(),
            pressed: HashMap::new(),
            scheduled_releases: Vec::new(),
            last_thumb: None,
            last_scan: None,
            scan_ended: None,
            started: Instant::now(),
            last_hooks: None,
            hooked: None,
            last_status: Instant::now(),
            last_retry: Instant::now(),
            reported: None,
            receivers: None,
            last_receivers: None,
            listeners: Vec::new(),
            watchers: HashMap::new(),
            woken: Arc::default(),
            scan_wanted: false,
            seen: HashSet::new(),
            last_away_ask: Instant::now(),
            ring_from: None,
            spotlit: None,
            spotlight: Vec::new(),
        })
    }

    pub fn configure(&mut self, config: Config) {
        let old = std::mem::replace(&mut self.config, config);
        *self.rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner) = rules_for(&self.config);
        *self.key_rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner) = key_rules_for(&self.config);
        // Any button or key whose binding changed while held must not leave a virtual button stuck down.
        let config = &self.config;
        let changed: Vec<&'static str> = self
            .pressed
            .keys()
            .copied()
            .chain(self.spotlit)
            .filter(|id| {
                let key_changed = key_id(id).is_some() && old.keyboard.keys.get(*id) != config.keyboard.keys.get(*id);
                let mouse_changed = old.mouse.buttons.get(*id) != config.mouse.buttons.get(*id);
                key_changed || mouse_changed
            })
            .collect();
        for id in changed {
            self.press(id, false);
        }
        for i in 0..self.clients.len() {
            self.clients[i].retries = 0;
            self.apply(i, Some(&old));
        }
        self.last_hooks = None;
    }

    fn release_all_pressed(&mut self) {
        let keys: Vec<Key> = self.pressed.drain().map(|(_, k)| k).collect();
        let pending: Vec<Vec<Key>> = self.scheduled_releases.drain(..).map(|(_, k)| k).collect();
        if (keys.is_empty() && pending.is_empty()) || self.output.is_none() {
            return;
        }
        if let Some(out) = self.output.clone() {
            for key in keys {
                inject::key(&out, key, false);
            }
            for combo in pending {
                inject::release_combo(&out, &combo);
            }
        }
    }

    /// Lets go of tapped keys at once. Called before anything else is pressed, so that a second tap is not
    /// swallowed by the first and does not pick up its modifiers.
    fn release_tapped(&mut self) {
        let Some(out) = &self.output else { return };
        for (_, combo) in self.scheduled_releases.drain(..) {
            inject::release_combo(out, &combo);
        }
    }

    fn flush_due_releases(&mut self) {
        if self.scheduled_releases.is_empty() {
            return;
        }
        let now = Instant::now();
        let mut due = Vec::new();
        let mut keep = Vec::new();
        for item in self.scheduled_releases.drain(..) {
            if item.0 <= now {
                due.push(item.1);
            } else {
                keep.push(item);
            }
        }
        self.scheduled_releases = keep;
        if let Some(out) = self.output.clone() {
            for combo in due {
                inject::release_combo(&out, &combo);
            }
        }
    }

    /// How long the main loop should wait before its next tick.
    pub fn next_wait(&self) -> Duration {
        let watched = |c: &HidppClient| self.watchers.get(&c.path).is_some_and(Watcher::alive);
        let base = if !self.has_devices() {
            Duration::from_millis(250)
        } else if self.clients.iter().all(watched) {
            WATCHED_WAIT
        } else {
            POLL_WAIT
        };
        self.scheduled_releases
            .iter()
            .map(|(at, _)| at.saturating_duration_since(Instant::now()))
            .min()
            .map_or(base, |soon| base.min(soon))
    }

    /// Writes the configured settings to one device. With `old`, only what changed.
    fn apply(&mut self, i: usize, old: Option<&Config>) {
        let retrying = old.is_none() && self.clients[i].retries > 0;
        let client = &mut self.clients[i];
        // One that is asleep or on another computer refuses every write. All of it is written again when the
        // device is heard from, so nothing is lost by waiting for that.
        if !client.reachable() {
            client.retries = 0;
            return;
        }
        let mut failed = false;
        let mut report = |what: &str, result: anyhow::Result<()>| {
            if let Err(e) = result {
                log::warn!("[engine] {what}: {e}");
                failed = true;
            }
        };
        if client.is_mouse() {
            let m = &self.config.mouse;
            if let Some(dpi) = m.dpi.filter(|_| old.is_none_or(|o| o.mouse.dpi != m.dpi)) {
                report("DPI", client.set_dpi(dpi));
            }
            if let Some(ss) = m.smart_shift.filter(|_| old.is_none_or(|o| o.mouse.smart_shift != m.smart_shift)) {
                if client.has_smart_shift() {
                    report("SmartShift", client.set_smart_shift(ss.mode, ss.threshold));
                }
            }
            let (gesture, mode_shift) = (m.buttons.contains_key("gesture"), m.buttons.contains_key("shift"));
            report("buttons", client.set_diversion(gesture, mode_shift));
            // Linux does these by taking the mouse over; on Windows the mouse does them itself.
            if cfg!(windows) {
                let wanted: Vec<(u16, bool)> = m
                    .buttons
                    .iter()
                    .filter_map(|(name, b)| Some((button_control(name)?, matches!(b, Binding::Gestures { .. }))))
                    .collect();
                report("buttons", client.set_mouse_buttons(&wanted));
                if client.wheel_idx.is_some() {
                    report("scroll direction", client.set_wheel_inverted(m.invert_scroll));
                }
                if client.thumb_idx.is_some() {
                    report("thumb wheel", client.set_thumb_wheel(m.thumbwheel.is_some(), m.invert_thumb));
                }
            }
        }
        if !client.is_mouse() {
            let keys = &self.config.keyboard.keys;
            let wanted: Vec<u16> =
                HIDPP_KEYS.iter().filter(|(id, _)| keys.contains_key(*id)).map(|(_, cid)| *cid).collect();
            report("keys", client.set_key_diversion(&wanted));
            let disabled = self.config.keyboard.disabled.as_ref();
            if let Some(disabled) = disabled.filter(|_| old.is_none_or(|o| o.keyboard.disabled.as_ref() != disabled)) {
                if client.disable_idx.is_some() {
                    report("disabled keys", client.set_disabled_keys(disabled).map(drop));
                    // Shown from what the keyboard says now, not from what was asked.
                    if old.is_some() {
                        client.refresh_keyboard();
                    }
                }
            }
        }
        // A device that was waking up may miss a write; try again shortly, a few times.
        client.retries = match (failed, retrying) {
            (false, _) => 0,
            (true, false) => 3,
            (true, true) => client.retries - 1,
        };
    }

    pub fn has_devices(&self) -> bool {
        !self.clients.is_empty()
    }

    /// A wake has arrived; what comes from now on is to send another.
    pub fn woken(&mut self) {
        self.woken.store(false, Ordering::SeqCst);
    }

    /// Starts and stops watching as devices and receivers come and go.
    fn watch(&mut self) {
        let wanted: HashSet<&str> = (self.clients.iter().map(|c| c.path.as_str()))
            .chain(self.listeners.iter().map(|l| l.path.as_str()))
            .collect();
        self.watchers.retain(|path, watcher| wanted.contains(path.as_str()) && watcher.alive());
        let new: Vec<&str> = wanted.into_iter().filter(|p| !self.watchers.contains_key(*p)).collect();
        if new.is_empty() {
            return;
        }
        let Ok(api) = hidapi::HidApi::new() else { return };
        for path in new {
            match Watcher::start(&api, path, &self.events, &self.woken) {
                Ok(watcher) => {
                    self.watchers.insert(path.to_string(), watcher);
                }
                Err(e) => log::debug!("[engine] cannot watch {path}: {e}"),
            }
        }
    }

    /// One turn of the loop. Returns true when Actions Ring should open.
    pub fn tick(&mut self) -> bool {
        // A known device sees to itself; one that was away when last scanned is looked for at once.
        for listener in &self.listeners {
            for slot in listener.come_back() {
                if !self.clients.iter().any(|c| c.path == listener.path && c.dev_idx == slot) {
                    self.scan_wanted = true;
                }
            }
        }
        if self.scan_wanted && !self.scanning {
            self.scan_wanted = false;
            self.last_scan = None;
        }
        let since = |t: Option<Instant>| t.map(|t| t.elapsed());
        // Linux hears of a device's return from the receiver or the new node.
        let away = cfg!(windows) && self.device_away();
        if !self.scanning && scan_due(self.started.elapsed(), since(self.last_scan), since(self.scan_ended), away) {
            self.last_scan = Some(Instant::now());
            self.scanning = self.scanner.send(self.open_slots()).is_ok();
        }
        self.flush_due_releases();
        self.read_restored();
        let mut ring = false;
        for i in 0..self.clients.len() {
            for event in self.clients[i].poll_events() {
                ring |= self.on_hidpp(i, event);
            }
        }
        self.clients.iter_mut().for_each(HidppClient::settle_link);
        let had_mouse = self.clients.iter().any(HidppClient::is_mouse);
        let had_keyboard = self.clients.iter().any(|c| !c.is_mouse());
        let before = self.clients.len();
        self.clients.retain(HidppClient::is_connected);
        if self.clients.len() != before {
            self.last_hooks = None;
        }
        let has_mouse = self.clients.iter().any(HidppClient::is_mouse);
        let has_keyboard = self.clients.iter().any(|c| !c.is_mouse());
        if (had_mouse && !has_mouse) || (had_keyboard && !has_keyboard) {
            if let Some(id) = self.spotlit {
                if if key_id(id).is_some() { !has_keyboard } else { !has_mouse } {
                    self.release_spotlight();
                }
            }
            let release_ids: Vec<&'static str> = self
                .pressed
                .keys()
                .copied()
                .filter(|id| {
                    let is_key = key_id(id).is_some();
                    (is_key && had_keyboard && !has_keyboard) || (!is_key && had_mouse && !has_mouse)
                })
                .collect();
            for id in release_ids {
                if let Some(key) = self.pressed.remove(id) {
                    if let Some(out) = self.output.clone() {
                        inject::key(&out, key, false);
                    }
                }
            }
        }
        if self.last_retry.elapsed() >= Duration::from_secs(3) {
            self.last_retry = Instant::now();
            for i in 0..self.clients.len() {
                if self.clients[i].retries > 0 {
                    self.apply(i, None);
                }
            }
        }
        if self.last_hooks.is_none_or(|t| t.elapsed() >= Duration::from_secs(2)) {
            self.manage_hooks();
            self.watch();
        }
        if self.last_status.elapsed() >= STATUS_EVERY {
            self.last_status = Instant::now();
            for client in &mut self.clients {
                client.ask_status();
            }
        }
        // One that is still listed while away answers as soon as it is back.
        if cfg!(windows) && self.last_away_ask.elapsed() >= AWAY_EVERY {
            self.last_away_ask = Instant::now();
            self.clients.iter_mut().filter(|c| !c.online).for_each(HidppClient::ask_status);
        }
        ring
    }

    /// Whether there is nothing at all, or a device found before cannot be reached now.
    fn device_away(&self) -> bool {
        self.clients.is_empty()
            || self.seen.iter().any(|unit| !self.clients.iter().any(|c| c.online && &c.unit_id == unit))
    }

    /// A device taken back from its profile is shown first, and only then given its settings and asked how it
    /// is now.
    fn read_restored(&mut self) {
        for i in 0..self.clients.len() {
            let Some(shown) = &self.reported else { return };
            if !self.clients[i].restored || !shown.iter().any(|d| d.id == self.clients[i].unit_id) {
                continue;
            }
            self.clients[i].restored = false;
            self.apply(i, None);
            let client = &mut self.clients[i];
            client.ask_status();
            if !client.is_mouse() {
                // The channels take a dozen requests and do not change by going away.
                client.refresh_keyboard_parts(false);
            }
        }
    }

    fn open_slots(&self) -> Open {
        self.clients.iter().map(|c| (c.path.clone(), c.dev_idx)).collect()
    }

    /// Takes in what a scan found. Devices are matched by unit id (or node+slot if unread), as one can be reached through two nodes.
    pub fn add(&mut self, client: HidppClient) {
        let known = self.clients.iter().position(|c| same_device(c, &client));
        if let Some(i) = known {
            if self.clients[i].online {
                return;
            }
            // It has come back another way, by Bluetooth, say, while its receiver still lists it.
            let mut old = self.clients.remove(i);
            old.forget_diversions();
            old.device = None;
        }
        log::info!("[engine] found {} (slot {})", client.name, client.dev_idx);
        log::debug!(
            "[engine] wheel {:?}, thumb wheel {:?}, divertible {:04x?}",
            client.wheel_idx,
            client.thumb_idx,
            client.divertible
        );
        if !client.unit_id.is_empty() {
            self.seen.insert(client.unit_id.clone());
        }
        self.clients.push(client);
        let i = self.clients.len() - 1;
        // For one known from before, the writes wait until it has been shown.
        if !self.clients[i].restored {
            self.apply(i, None);
        }
        crate::timing::mark(format_args!("ready: {}", self.clients[i].name));
        self.last_hooks = None;
    }

    /// Unpairs one device from its receiver. It is forgotten here only once the receiver has let it go.
    pub fn remove(&mut self, unit: &str) -> Result<(), String> {
        let i = self.clients.iter().position(|c| c.unit_id == unit).ok_or("That device is no longer connected")?;
        self.clients[i].unpair().map_err(|e| e.to_string())?;
        let mut client = self.clients.remove(i);
        log::info!("[engine] unpaired {}", client.name);
        self.seen.remove(&client.unit_id);
        // There is nothing left to give the buttons back to.
        client.forget_diversions();
        self.last_hooks = None;
        Ok(())
    }

    /// Writes a mouse's default pointer speed and wheel behaviour, reads them back, and gives its buttons to it
    /// again. The error names what did not take.
    pub fn reset_mouse(&mut self, unit: &str, dpi: u16, smart_shift: SmartShift) -> Result<(), String> {
        let client = self
            .clients
            .iter_mut()
            .find(|c| c.unit_id == unit && c.is_mouse() && c.online)
            .ok_or("The mouse is not connected")?;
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
        if failed.is_empty() {
            Ok(())
        } else {
            Err(format!("The mouse did not take the default {}", failed.join(", ")))
        }
    }

    /// Puts the cursor somewhere. The units are the platform's: see `inject::Pointer::place`.
    pub fn place_pointer(&mut self, x: f64, y: f64) -> Result<(), String> {
        if self.pointer.is_none() {
            self.pointer = Some(inject::Pointer::create().map_err(|e| e.to_string())?);
        }
        let pointer = self.pointer.as_mut().ok_or("There is no pointer to move")?;
        pointer.place(x, y).map_err(|e| e.to_string())
    }

    /// Sends devices to other computers, in the order given (the keyboard before the mouse, so that a
    /// refusal leaves both where they are). Returns the ones that left, and why it stopped, if it did.
    /// A keyboard that cannot be reached is passed over: the mouse may still go.
    pub fn switch_hosts(&mut self, moves: &[(String, u8)]) -> (Vec<String>, Option<String>) {
        let mut moved = Vec::new();
        // Nothing moves while anything is held down: it would stay down here.
        for (unit, _) in moves {
            let Some(client) = self.clients.iter().find(|c| &c.unit_id == unit) else { continue };
            let products = client.product_ids.iter().copied().collect();
            if client.is_mouse() && hook::button_held(&products) {
                return (moved, Some("A mouse button is held down".into()));
            }
            if !client.is_mouse() && hook::keys_held(&products) {
                return (moved, Some("A key is held down".into()));
            }
        }
        self.release_all_pressed();
        for (unit, host) in moves {
            let found = self.clients.iter_mut().find(|c| &c.unit_id == unit);
            let Some(client) = found else { continue };
            if !client.reachable_for_switch() {
                if client.is_mouse() {
                    return (moved, Some("The mouse is not connected".into()));
                }
                continue;
            }
            if let Err(e) = client.change_host(*host) {
                log::warn!("[engine] switch {}: {e}", client.name);
                return (moved, Some(e.to_string()));
            }
            moved.push(unit.clone());
        }
        (moved, None)
    }

    pub fn scan_finished(&mut self) {
        self.scanning = false;
        self.scan_ended = Some(Instant::now());
    }

    /// One scan, waited for. Used by `--probe`.
    pub fn scan_now(&mut self) -> anyhow::Result<()> {
        let found = Mutex::new(Vec::new());
        find(&mut hidapi::HidApi::new()?, &self.open_slots(), &Known::default(), |client| {
            found.lock().unwrap_or_else(std::sync::PoisonError::into_inner).push(client);
        });
        for client in found.into_inner().unwrap_or_else(std::sync::PoisonError::into_inner) {
            self.add(client);
        }
        Ok(())
    }

    fn manage_hooks(&mut self) {
        // Cleared when the settings or the devices change, which asks for a fresh look.
        let asked = self.last_hooks.replace(Instant::now()).is_none();
        // Listing opens every input device, so it is done only when something could have changed.
        let stamp = hook::nodes_stamp();
        if !asked && stamp.is_some() && self.hooked == stamp && self.hooks.iter().all(Hook::is_running) {
            return;
        }
        self.hooked = None;
        let mut complete = true;
        let mut wanted = Vec::new();
        for (rules, mouse) in [(&self.rules, true), (&self.key_rules, false)] {
            let needed = rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner).needs_grab();
            let products: HashSet<u16> = self
                .clients
                .iter()
                .filter(|c| c.is_mouse() == mouse)
                .flat_map(|c| c.product_ids.iter().copied())
                .collect();
            if needed && !products.is_empty() {
                let paths = if mouse { hook::mice(&products) } else { hook::keyboards(&products) };
                complete &= !paths.is_empty();
                wanted.extend(paths.into_iter().map(|path| (path, rules.clone())));
            }
        }
        self.hooks.retain(|h| h.is_running() && wanted.iter().any(|(path, _)| *path == h.path));
        for (path, rules) in wanted {
            if self.hooks.iter().any(|h| h.path == path) {
                continue;
            }
            let Some(out) = self.output() else { return };
            match Hook::start(path.clone(), rules, out, self.events.clone()) {
                Ok(h) => {
                    log::info!("[engine] remapping {}", h.path);
                    self.refused.remove(&path);
                    self.hooks.push(h);
                }
                Err(e) => {
                    complete = false;
                    if self.refused.insert(path.clone()) {
                        log::warn!("[engine] {path} not remapped, will keep trying: {e:#}");
                    }
                }
            }
        }
        // Anything missing is looked for again next time.
        if complete {
            self.hooked = stamp;
        }
    }

    fn output(&mut self) -> Option<inject::Output> {
        if self.output.is_none() {
            match inject::create() {
                Ok(out) => {
                    self.output = Some(out);
                    // Give the desktop a moment to notice the new device before it is used.
                    std::thread::sleep(Duration::from_millis(200));
                }
                Err(e) => log::warn!("[engine] no virtual input device (/dev/uinput): {e}"),
            }
        }
        self.output.clone()
    }

    fn on_hidpp(&mut self, i: usize, event: HidppEvent) -> bool {
        match event {
            HidppEvent::GestureDown => self.press("gesture", true),
            HidppEvent::GestureUp => self.press("gesture", false),
            HidppEvent::GestureMove { dx, dy } => self.motion(Some("gesture"), dx.into(), dy.into()),
            HidppEvent::ButtonMove { dx, dy } => self.motion(None, dx.into(), dy.into()),
            HidppEvent::Thumb(ticks) => self.thumb(ticks),
            // Other actions are a tap; only the pointer effect lasts as long as the button is down.
            HidppEvent::ModeShiftDown => {
                let ring = self.press("shift", true);
                self.spotlit != Some("shift") && self.press("shift", false) || ring
            }
            HidppEvent::ModeShiftUp => self.spotlit == Some("shift") && self.press("shift", false),
            HidppEvent::Reconnected => {
                let client = &mut self.clients[i];
                // Its release will not be reported.
                if self.spotlit.is_some_and(|id| key_id(id).is_none() == client.is_mouse()) {
                    self.release_spotlight();
                }
                let client = &mut self.clients[i];
                // The device has forgotten them, so they must be written again.
                client.forget_diversions();
                self.apply(i, None);
                self.clients[i].refresh_keyboard();
                // Its battery was dropped when it went.
                self.clients[i].ask_status();
                false
            }
            HidppEvent::Key { id, down } => self.press(id, down),
            HidppEvent::BacklightChanged => {
                self.clients[i].refresh_keyboard();
                false
            }
            HidppEvent::Battery(b) => {
                self.clients[i].battery = Some(b);
                false
            }
        }
    }

    pub fn on_hook(&mut self, event: HookEvent) -> bool {
        match event {
            HookEvent::Button { key, down } => button_of(key).is_some_and(|b| self.press(b, down)),
            HookEvent::Motion { dx, dy } => self.motion(None, dx, dy),
            HookEvent::Thumb(ticks) => self.thumb(ticks),
        }
    }

    fn press(&mut self, button: &'static str, down: bool) -> bool {
        log::debug!("[engine] {button} {}", if down { "down" } else { "up" });
        if !down {
            if self.spotlit == Some(button) {
                self.release_spotlight();
            }
            if let Some(key) = self.pressed.remove(button) {
                if let Some(out) = self.output() {
                    inject::key(&out, key, false);
                }
            }
        }
        let key = || self.config.keyboard.keys.get(button).map(|action| Binding::Action { action: action.clone() });
        match self.config.mouse.buttons.get(button).cloned().or_else(key) {
            Some(Binding::Action { action }) if down => {
                if output(&action) == Some(Action::Spotlight) && self.spotlit.is_none() {
                    self.spotlit = Some(button);
                    self.spotlight.push((true, button));
                }
                let ring = self.run(&action, Some(button));
                self.ring_from_control(ring, button)
            }
            Some(Binding::Gestures { gestures }) if down => {
                log::debug!("[engine] gesture on {button}: {gestures:?}");
                self.gestures.insert(button, Gesture::default());
                false
            }
            Some(Binding::Gestures { gestures }) => {
                let click = self.gestures.remove(button).is_some_and(|g| g.is_click());
                let ring = click && self.run(&gestures.click, None);
                self.ring_from_control(ring, button)
            }
            _ => false,
        }
    }

    fn release_spotlight(&mut self) {
        if let Some(button) = self.spotlit.take() {
            self.spotlight.push((false, button));
        }
    }

    /// What has happened to the pointer effect since last asked: down or up, and which control did it.
    pub fn take_spotlight(&mut self) -> Vec<(bool, &'static str)> {
        std::mem::take(&mut self.spotlight)
    }

    fn ring_from_control(&mut self, ring: bool, control: &'static str) -> bool {
        if ring {
            self.ring_from = Some(control);
        }
        ring
    }

    /// Movement for one button's gesture, or for whichever mouse button is gesturing.
    fn motion(&mut self, button: Option<&'static str>, dx: i32, dy: i32) -> bool {
        let found = self.gestures.iter_mut().find(|(b, _)| button.map_or(**b != "gesture", |wanted| wanted == **b));
        let Some((&button, gesture)) = found else { return false };
        let Some(direction) = gesture.motion(dx, dy) else { return false };
        log::debug!("[engine] {button} gesture {direction:?}");
        let Some(Binding::Gestures { gestures }) = self.config.mouse.buttons.get(button) else { return false };
        let action = match direction {
            Direction::Left => &gestures.left,
            Direction::Right => &gestures.right,
            Direction::Up => &gestures.up,
            Direction::Down => &gestures.down,
        }
        .clone();
        let ring = self.run(&action, None);
        self.ring_from_control(ring, button)
    }

    fn thumb(&mut self, ticks: i32) -> bool {
        log::debug!("[engine] thumb wheel {ticks}");
        let Some(wheel) = self.config.mouse.thumbwheel.clone() else { return false };
        let action = if ticks > 0 { wheel.right } else { wheel.left };
        // Volume follows the wheel closely; anything else is once per turn of it.
        let wait = if action.starts_with("volume") { 60 } else { 350 };
        if self.last_thumb.is_some_and(|t| t.elapsed() < Duration::from_millis(wait)) {
            return false;
        }
        self.last_thumb = Some(Instant::now());
        self.run(&action, None)
    }

    /// Performs an action. `holder` is the button that keeps a mouse-button action pressed.
    pub fn run(&mut self, id: &str, holder: Option<&'static str>) -> bool {
        let Some(action) = output(id) else {
            log::warn!("[engine] unknown action {id}");
            return false;
        };
        match action {
            Action::Ring => return true,
            // Only a held control shows it (see `press`): a gesture or a single run has nothing to hold.
            Action::Nothing | Action::Spotlight => {}
            Action::Backlight(step) => self.step_backlight(step),
            Action::ToggleSmartShift => {
                for client in self.clients.iter().filter(|c| c.has_smart_shift()) {
                    if let Some([mode, threshold]) = client.read_smart_shift() {
                        let next = if mode == 1 { 2 } else { 1 };
                        if let Err(e) = client.set_smart_shift(next, threshold) {
                            log::warn!("[engine] wheel mode: {e}");
                        }
                    }
                }
            }
            Action::Keys(keys) => {
                self.release_tapped();
                if let Some(out) = self.output() {
                    let release = inject::press_combo(&out, &keys);
                    self.scheduled_releases.push((Instant::now() + TAP_HOLD, release));
                }
            }
            Action::Mouse(key) => {
                self.release_tapped();
                if let Some(out) = self.output() {
                    inject::key(&out, key, true);
                    match holder {
                        Some(button) => {
                            self.pressed.insert(button, key);
                        }
                        None => inject::key(&out, key, false),
                    }
                }
            }
        }
        false
    }

    fn step_backlight(&mut self, step: i8) {
        let now = self.clients.iter().filter_map(|c| c.keyboard.as_ref()?.backlight.as_ref()).next();
        let Some(now) = now else { return };
        let level = now.level.saturating_add_signed(step).min(now.levels.saturating_sub(1));
        let _ = self.set_backlight(&BacklightPatch { level: Some(level), ..Default::default() });
    }

    /// A change asked for on screen. It succeeds only if the keyboard reports it afterwards.
    pub fn set_backlight(&mut self, patch: &BacklightPatch) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| c.has_backlight()) {
            result = match client.write_backlight(patch) {
                Ok(now) => {
                    if let Some(state) = &mut client.keyboard {
                        state.backlight = Some(now);
                    }
                    Ok(())
                }
                Err(e) => {
                    log::warn!("[engine] backlight: {e}");
                    Err(e.to_string())
                }
            };
        }
        // Told even when nothing changed, so that a refused setting does not stay on screen.
        self.reported = None;
        result
    }

    /// The keys to switch off, asked for on screen. Kept for reconnects only once the keyboard has them.
    pub fn set_disabled(&mut self, keys: Vec<String>) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| c.disable_idx.is_some()) {
            result = match client.set_disabled_keys(&keys) {
                Ok(off) => {
                    if let Some(state) = &mut client.keyboard {
                        state.disabled = Some(off);
                    }
                    Ok(())
                }
                Err(e) => {
                    log::warn!("[engine] disabled keys: {e}");
                    Err(e.to_string())
                }
            };
        }
        if result.is_ok() {
            self.config.keyboard.disabled = Some(keys);
        }
        self.reported = None;
        result
    }

    /// The F keys or the layout, asked for on screen. The keyboard keeps both itself, so nothing is saved.
    pub fn set_keyboard_option(
        &mut self,
        standard_f_keys: Option<bool>,
        os_layout: Option<bool>,
    ) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| !c.is_mouse()) {
            let fn_keys = standard_f_keys.map(|on| client.set_standard_f_keys(on)).transpose();
            let layout = os_layout.map(|on| client.set_os_layout(on)).transpose();
            if let (Some(state), Ok(now)) = (&mut client.keyboard, &fn_keys) {
                state.standard_f_keys = now.or(state.standard_f_keys);
            }
            if let (Some(state), Ok(now)) = (&mut client.keyboard, &layout) {
                state.os_layout = now.or(state.os_layout);
            }
            result = fn_keys.and(layout).map(drop).map_err(|e| {
                log::warn!("[engine] keyboard option: {e}");
                e.to_string()
            });
        }
        self.reported = None;
        result
    }

    /// Reads the keyboards again, for what can change without telling: backlight and Easy-Switch.
    pub fn refresh(&mut self, hosts: bool) {
        for client in &mut self.clients {
            client.refresh_keyboard_parts(hosts);
        }
        // A keyboard that lost power has its keys back on; give it the setting again.
        if let Some(disabled) = &self.config.keyboard.disabled {
            for client in &mut self.clients {
                let Some(state) = &client.keyboard else { continue };
                let Some(off) = &state.disabled else { continue };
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
        self.reported = None;
    }

    /// Looks closely for a while, as after launch: a device may just have been paired or connected.
    pub fn rescan_soon(&mut self) {
        self.started = Instant::now();
        self.scan_ended = self.scan_ended.and_then(|t| t.checked_sub(STARTING_PAUSE));
    }

    /// The receivers plugged in, when they differ from the last ones returned.
    pub fn changed_receivers(&mut self) -> Option<Vec<Receiver>> {
        if self.last_receivers.is_some_and(|t| t.elapsed() < RECEIVERS_EVERY) {
            return None;
        }
        self.last_receivers = Some(Instant::now());
        let now = pairing::receivers();
        if self.receivers.as_ref() == Some(&now) {
            return None;
        }
        self.receivers = Some(now.clone());
        self.listen(&now);
        self.rescan_soon();
        Some(now)
    }

    fn listen(&mut self, receivers: &[Receiver]) {
        self.listeners.clear();
        let Ok(api) = hidapi::HidApi::new() else { return };
        for receiver in receivers.iter().filter(|r| r.accessible) {
            self.last_hooks = None;
            match Listener::open(&api, &receiver.id) {
                Ok(listener) => self.listeners.push(listener),
                Err(e) => log::warn!("[engine] cannot listen to {}: {e}", receiver.id),
            }
        }
    }

    /// The device list, when it differs from the last one returned.
    pub fn changed_report(&mut self) -> Option<Vec<DeviceReport>> {
        let now: Vec<DeviceReport> = self
            .clients
            .iter()
            .map(|c| DeviceReport {
                id: c.unit_id.clone(),
                connection: c.connection,
                online: c.online,
                name: c.name.clone(),
                kind: if c.is_mouse() { "mouse" } else { "keyboard" },
                battery: c.battery.clone(),
                keyboard: c.keyboard.clone(),
                host: c.host,
            })
            .collect();
        (self.reported.as_ref() != Some(&now)).then(|| {
            self.reported = Some(now.clone());
            now
        })
    }

    /// Current values read from the devices, for `--probe`. Writes nothing.
    pub fn probe_report(&self) -> Vec<serde_json::Value> {
        self.clients
            .iter()
            .map(|c| {
                serde_json::json!({
                    "name": c.name,
                    "slot": c.dev_idx,
                    "node": c.path,
                    "productIds": c.product_ids.iter().map(|p| format!("{p:04x}")).collect::<Vec<_>>(),
                    "kind": if c.is_mouse() { "mouse" } else { "keyboard" },
                    "battery": c.battery,
                    "host": c.host,
                    "dpi": c.read_dpi(),
                    "smartShift": c.read_smart_shift(),
                    "keyboard": c.keyboard,
                })
            })
            .collect()
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        self.release_all_pressed();
    }
}

fn same_device(a: &HidppClient, b: &HidppClient) -> bool {
    if !a.unit_id.is_empty() && !b.unit_id.is_empty() {
        a.unit_id == b.unit_id
    } else {
        a.path == b.path && a.dev_idx == b.dev_idx
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config(json: &str) -> Config {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn scans_follow_closely_only_just_after_launch() {
        let secs = |s| Some(Duration::from_secs(s));
        assert!(scan_due(Duration::ZERO, None, None, false));
        assert!(!scan_due(Duration::from_secs(5), secs(1), Some(Duration::from_millis(500)), false));
        assert!(scan_due(Duration::from_secs(5), secs(2), secs(1), false));
        assert!(!scan_due(Duration::from_secs(60), secs(2), secs(2), false));
        assert!(scan_due(Duration::from_secs(60), secs(10), secs(9), false));
        // A device that is away is looked for much sooner.
        assert!(scan_due(Duration::from_secs(60), secs(2), secs(1), true));
        assert!(!scan_due(Duration::from_secs(60), secs(2), Some(Duration::from_millis(500)), true));
    }

    #[test]
    fn an_empty_configuration_takes_nothing() {
        assert!(!rules_for(&config("{}")).needs_grab());
    }

    #[test]
    fn hidpp_buttons_and_device_settings_need_no_grab() {
        let c = config(r#"{"mouse":{"dpi":1000,"buttons":{"gesture":{"action":"copy"},"shift":{"action":"none"}}}}"#);
        assert!(!rules_for(&c).needs_grab());
    }

    #[test]
    fn a_remapped_side_button_is_taken() {
        let c = config(
            r#"{"mouse":{"buttons":{"back":{"gestures":{"left":"copy","right":"paste","up":"none","down":"none","click":"undo"}}}}}"#,
        );
        let rules = rules_for(&c);
        assert!(rules.needs_grab());
        assert!(rules.taken.contains(&Key::BTN_SIDE.0) && rules.gestures.contains(&Key::BTN_SIDE.0));
    }
    #[test]
    fn configure_releases_held_mouse_button_on_change() {
        let (tx, _rx) = channel();
        let mut engine = Engine::new(tx).unwrap();
        engine.configure(config(r#"{"mouse":{"buttons":{"middle":{"action":"mouse_back_click"}}}}"#));
        engine.pressed.insert("middle", Key::BTN_SIDE);
        engine.configure(Config::default());
        assert!(!engine.pressed.contains_key("middle"));
    }

    #[test]
    fn the_pointer_effect_lasts_as_long_as_its_control() {
        let (tx, _rx) = channel();
        let mut engine = Engine::new(tx).unwrap();
        let spot = r#"{"action":"spotlight"}"#;
        engine.configure(config(&format!(r#"{{"mouse":{{"buttons":{{"back":{spot},"forward":{spot}}}}}}}"#)));
        engine.press("back", true);
        // Only one control holds it at a time.
        engine.press("forward", true);
        engine.press("forward", false);
        assert_eq!(engine.take_spotlight(), [(true, "back")]);
        engine.press("back", false);
        assert_eq!(engine.take_spotlight(), [(false, "back")]);
    }

    #[test]
    fn rebinding_a_held_control_releases_the_pointer_effect() {
        let (tx, _rx) = channel();
        let mut engine = Engine::new(tx).unwrap();
        engine.configure(config(r#"{"mouse":{"buttons":{"back":{"action":"spotlight"}}}}"#));
        engine.press("back", true);
        engine.configure(Config::default());
        assert_eq!(engine.take_spotlight(), [(true, "back"), (false, "back")]);
    }

    #[test]
    fn next_wait_shrinks_for_scheduled_release() {
        let (tx, _rx) = channel();
        let mut engine = Engine::new(tx).unwrap();
        engine.scheduled_releases.push((Instant::now() + Duration::from_millis(2), vec![Key::KEY_C]));
        assert!(engine.next_wait() <= Duration::from_millis(5));
    }
}

/// The whole path on real input devices: a made-up mouse is grabbed, remapped and replayed, and the result is
/// read from the virtual device with a grab of its own, so none of it reaches the desktop.
/// Needs /dev/uinput: `cargo test -- --ignored --test-threads=1`.
#[cfg(all(test, target_os = "linux"))]
mod live {
    use super::*;
    use evdev::uinput::{VirtualDevice, VirtualDeviceBuilder};
    use evdev::{AttributeSet, Device, EventType, InputEvent, RelativeAxisType as Rel};
    use std::os::fd::AsRawFd;
    use std::sync::mpsc::{channel, Receiver};
    use std::thread::sleep;

    struct Rig {
        mouse: VirtualDevice,
        engine: Engine,
        rx: Receiver<Message>,
        seen: Device,
        ring: bool,
    }

    fn node(device: &mut VirtualDevice) -> std::path::PathBuf {
        sleep(Duration::from_millis(300));
        device.enumerate_dev_nodes_blocking().unwrap().next().unwrap().unwrap()
    }

    impl Rig {
        fn new(json: &str) -> Rig {
            let keys: AttributeSet<Key> = (Key::BTN_LEFT.0..=Key::BTN_TASK.0).map(Key).collect();
            let axes: AttributeSet<Rel> = [
                Rel::REL_X,
                Rel::REL_Y,
                Rel::REL_WHEEL,
                Rel::REL_HWHEEL,
                Rel::REL_WHEEL_HI_RES,
                Rel::REL_HWHEEL_HI_RES,
            ]
            .into_iter()
            .collect();
            let builder = VirtualDeviceBuilder::new().unwrap().name("logi-clone test mouse");
            let mut mouse = builder.with_keys(&keys).unwrap().with_relative_axes(&axes).unwrap().build().unwrap();
            let (tx, rx) = channel();
            let mut engine = Engine::new(tx.clone()).unwrap();
            let out = inject::create().unwrap();
            let mut seen = Device::open(node(&mut out.lock().unwrap())).unwrap();
            seen.grab().unwrap();
            let flags = nix::fcntl::OFlag::O_NONBLOCK;
            nix::fcntl::fcntl(seen.as_raw_fd(), nix::fcntl::FcntlArg::F_SETFL(flags)).unwrap();
            engine.output = Some(out.clone());
            engine.configure(serde_json::from_str(json).unwrap());
            let path = node(&mut mouse).to_string_lossy().into_owned();
            engine.hooks.push(Hook::start(path, engine.rules.clone(), out, tx).unwrap());
            Rig { mouse, engine, rx, seen, ring: false }
        }

        /// Sends one report from the mouse and returns what came out, as (code, value) of keys and motion.
        fn send(&mut self, events: &[InputEvent]) -> Vec<(u16, i32)> {
            self.mouse.emit(events).unwrap();
            sleep(Duration::from_millis(60));
            while let Ok(Message::Hook(event)) = self.rx.try_recv() {
                self.ring |= self.engine.on_hook(event);
            }
            sleep(Duration::from_millis(60));
            self.engine.flush_due_releases();
            let mut out = Vec::new();
            while let Ok(batch) = self.seen.fetch_events() {
                out.extend(
                    batch.filter(|e| e.event_type() != EventType::SYNCHRONIZATION).map(|e| (e.code(), e.value())),
                );
            }
            out
        }

        fn button(&mut self, key: Key, down: bool) -> Vec<(u16, i32)> {
            self.send(&[InputEvent::new(EventType::KEY, key.0, down as i32)])
        }

        fn click(&mut self, key: Key) -> Vec<(u16, i32)> {
            let mut out = self.button(key, true);
            out.extend(self.button(key, false));
            out
        }

        fn rel(&mut self, axis: Rel, value: i32) -> Vec<(u16, i32)> {
            self.send(&[InputEvent::new(EventType::RELATIVE, axis.0, value)])
        }
    }

    fn tap(keys: &[Key]) -> Vec<(u16, i32)> {
        keys.iter().map(|k| (k.0, 1)).chain(keys.iter().rev().map(|k| (k.0, 0))).collect()
    }

    const GESTURES: &str =
        r#"{"gestures":{"left":"copy","right":"paste","up":"volume_up","down":"volume_down","click":"undo"}}"#;

    #[test]
    #[ignore]
    fn unmapped_input_passes_through() {
        let mut rig = Rig::new(r#"{"mouse":{"buttons":{"back":{"action":"copy"}}}}"#);
        assert_eq!(rig.click(Key::BTN_LEFT), [(Key::BTN_LEFT.0, 1), (Key::BTN_LEFT.0, 0)]);
        assert_eq!(rig.click(Key::BTN_EXTRA), [(Key::BTN_EXTRA.0, 1), (Key::BTN_EXTRA.0, 0)]);
        let diagonal = [InputEvent::new(EventType::RELATIVE, 0, 5), InputEvent::new(EventType::RELATIVE, 1, -3)];
        assert_eq!(rig.send(&diagonal), [(0, 5), (1, -3)]);
        assert_eq!(rig.rel(Rel::REL_WHEEL, 1), [(Rel::REL_WHEEL.0, 1)]);
        assert_eq!(rig.rel(Rel::REL_HWHEEL, 1), [(Rel::REL_HWHEEL.0, 1)]);
    }

    #[test]
    #[ignore]
    fn buttons_send_their_actions() {
        let mut rig = Rig::new(
            r#"{"mouse":{"buttons":{"back":{"action":"copy"},"forward":{"action":"custom:ctrl+shift+t"},"middle":{"action":"mouse_back_click"}}}}"#,
        );
        assert_eq!(rig.click(Key::BTN_SIDE), tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]));
        assert_eq!(rig.click(Key::BTN_EXTRA), tap(&[Key::KEY_LEFTCTRL, Key::KEY_LEFTSHIFT, Key::KEY_T]));
        // A mouse-button action stays down as long as the button does.
        assert_eq!(rig.button(Key::BTN_MIDDLE, true), [(Key::BTN_SIDE.0, 1)]);
        assert_eq!(rig.button(Key::BTN_MIDDLE, false), [(Key::BTN_SIDE.0, 0)]);
    }

    #[test]
    #[ignore]
    fn gestures_hold_the_cursor_and_pick_a_direction() {
        let mut rig = Rig::new(&format!(r#"{{"mouse":{{"buttons":{{"back":{GESTURES}}}}}}}"#));
        let cases: [(Rel, i32, Key); 4] = [
            (Rel::REL_X, -80, Key::KEY_C),
            (Rel::REL_X, 80, Key::KEY_V),
            (Rel::REL_Y, -80, Key::KEY_VOLUMEUP),
            (Rel::REL_Y, 80, Key::KEY_VOLUMEDOWN),
        ];
        for (axis, value, key) in cases {
            assert_eq!(rig.button(Key::BTN_SIDE, true), []);
            let moved = rig.rel(axis, value);
            assert!(moved.contains(&(key.0, 1)), "{key:?} missing from {moved:?}");
            assert!(!moved.iter().any(|&(c, v)| c == axis.0 && v == value), "the cursor moved");
            assert_eq!(rig.button(Key::BTN_SIDE, false), [], "no click after a gesture");
        }
        assert_eq!(rig.click(Key::BTN_SIDE), tap(&[Key::KEY_LEFTCTRL, Key::KEY_Z]));
        assert_eq!(rig.rel(Rel::REL_X, 7), [(Rel::REL_X.0, 7)], "the cursor is free again");
    }

    #[test]
    #[ignore]
    fn the_thumb_wheel_and_scroll_direction() {
        let mut rig =
            Rig::new(r#"{"mouse":{"invertScroll":true,"thumbwheel":{"right":"volume_up","left":"volume_down"}}}"#);
        assert_eq!(rig.rel(Rel::REL_WHEEL, 1), [(Rel::REL_WHEEL.0, -1)]);
        assert_eq!(rig.rel(Rel::REL_WHEEL_HI_RES, 120), [(Rel::REL_WHEEL_HI_RES.0, -120)]);
        assert_eq!(rig.rel(Rel::REL_HWHEEL, 1), tap(&[Key::KEY_VOLUMEUP]));
        assert_eq!(rig.rel(Rel::REL_HWHEEL, -1), tap(&[Key::KEY_VOLUMEDOWN]));
    }

    #[test]
    #[ignore]
    fn the_ring_is_asked_for_and_nothing_is_typed() {
        let mut rig = Rig::new(r#"{"mouse":{"buttons":{"forward":{"action":"actions_ring_open"}}}}"#);
        assert_eq!(rig.click(Key::BTN_EXTRA), []);
        assert!(rig.ring);
    }

    #[test]
    #[ignore]
    fn each_button_asks_for_its_own_ring() {
        let ring = r#"{"action":"actions_ring_open"}"#;
        let mut rig =
            Rig::new(&format!(r#"{{"mouse":{{"buttons":{{"forward":{ring},"back":{ring},"middle":{ring}}}}}}}"#));
        for (button, name) in [
            (Key::BTN_EXTRA, "forward"),
            (Key::BTN_SIDE, "back"),
            (Key::BTN_MIDDLE, "middle"),
            (Key::BTN_EXTRA, "forward"),
        ] {
            assert_eq!(rig.click(button), []);
            assert_eq!(rig.engine.ring_from.take(), Some(name));
        }
        // Keys that reach us over HID++ say who they are the same way.
        rig.engine.configure(
            serde_json::from_str(r#"{"keyboard":{"keys":{"f9":"actions_ring_open","top1":"actions_ring_open"}}}"#)
                .unwrap(),
        );
        for key in ["f9", "top1"] {
            assert!(rig.engine.press(key, true));
            rig.engine.press(key, false);
            assert_eq!(rig.engine.ring_from.take(), Some(key));
        }
    }

    #[test]
    #[ignore]
    fn a_second_tap_is_not_swallowed_by_the_first() {
        let mut rig = Rig::new("{}");
        rig.engine.run("copy", None);
        rig.engine.run("copy", None);
        let copy = tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]);
        assert_eq!(rig.send(&[]), [copy.clone(), copy].concat());
    }

    #[test]
    #[ignore]
    fn switching_profile_while_a_button_is_down_leaves_nothing_stuck() {
        let mut rig = Rig::new(r#"{"mouse":{"buttons":{"middle":{"action":"mouse_back_click"}}}}"#);
        assert_eq!(rig.button(Key::BTN_MIDDLE, true), [(Key::BTN_SIDE.0, 1)]);
        rig.engine.configure(Config::default());
        assert_eq!(rig.send(&[]), [(Key::BTN_SIDE.0, 0)]);
        assert_eq!(rig.button(Key::BTN_MIDDLE, false), []);
        // And a button held when the grab is given up is released on the way out.
        assert_eq!(rig.button(Key::BTN_LEFT, true), [(Key::BTN_LEFT.0, 1)]);
        rig.engine.hooks.clear();
        let released: Vec<_> = rig.seen.fetch_events().unwrap().map(|e| (e.code(), e.value())).collect();
        assert!(released.contains(&(Key::BTN_LEFT.0, 0)), "{released:?}");
    }

    #[test]
    #[ignore]
    fn navigation_keys_are_remapped_and_typing_passes() {
        let keys: AttributeSet<Key> =
            [Key::KEY_A, Key::KEY_INSERT, Key::KEY_HOME, Key::KEY_CAPSLOCK].into_iter().collect();
        let builder = VirtualDeviceBuilder::new().unwrap().name("logi-clone test keyboard");
        let mut keyboard = builder.with_keys(&keys).unwrap().build().unwrap();
        let (tx, rx) = channel();
        let mut engine = Engine::new(tx.clone()).unwrap();
        let out = inject::create().unwrap();
        let mut seen = Device::open(node(&mut out.lock().unwrap())).unwrap();
        seen.grab().unwrap();
        nix::fcntl::fcntl(seen.as_raw_fd(), nix::fcntl::FcntlArg::F_SETFL(nix::fcntl::OFlag::O_NONBLOCK)).unwrap();
        engine.output = Some(out.clone());
        engine.configure(serde_json::from_str(r#"{"keyboard":{"keys":{"insert":"copy","home":"home"}}}"#).unwrap());
        let path = node(&mut keyboard).to_string_lossy().into_owned();
        engine.hooks.push(Hook::start(path, engine.key_rules.clone(), out, tx).unwrap());
        let mut press = |engine: &mut Engine, key: Key| {
            for value in [1, 0] {
                keyboard.emit(&[InputEvent::new(EventType::KEY, key.0, value)]).unwrap();
                sleep(Duration::from_millis(60));
                while let Ok(Message::Hook(event)) = rx.try_recv() {
                    engine.on_hook(event);
                }
            }
            sleep(Duration::from_millis(60));
            engine.flush_due_releases();
            let mut got = Vec::new();
            while let Ok(batch) = seen.fetch_events() {
                got.extend(batch.filter(|e| e.event_type() == EventType::KEY).map(|e| (e.code(), e.value())));
            }
            got
        };
        assert_eq!(press(&mut engine, Key::KEY_A), [(Key::KEY_A.0, 1), (Key::KEY_A.0, 0)]);
        assert_eq!(press(&mut engine, Key::KEY_INSERT), tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]));
        assert_eq!(press(&mut engine, Key::KEY_HOME), tap(&[Key::KEY_HOME]));
        assert_eq!(press(&mut engine, Key::KEY_CAPSLOCK), tap(&[Key::KEY_CAPSLOCK]));
    }
}
