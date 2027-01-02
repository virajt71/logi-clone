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
use crate::scroll::{Scaler, Steps, NOTCH};
use crate::watch::Watcher;
use crate::Message;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

mod apply;
mod dispatch;
mod hooks;
mod problems;
mod report;
mod requests;
mod retry;
mod scan;
mod worker;

use apply::*;
pub use apply::{key_rules_for, rules_for};
use dispatch::*;
pub use problems::Problem;
pub use report::DeviceReport;
use requests::{Switching, Waiting};
use retry::Reopen;
pub use scan::probe;
use scan::*;
pub use worker::FromDevice;
use worker::{Command, DeviceState, Failure};

/// How often each device is asked for its battery, which also tells whether it is still there.
/// How often the receivers plugged in are counted, so one plugged in or pulled out shows at once.
const RECEIVERS_EVERY: Duration = Duration::from_secs(2);
const STATUS_EVERY: Duration = Duration::from_secs(10);
/// How long the loop rests with devices whose reports wake it, and with one that cannot be watched.
const WATCHED_WAIT: Duration = Duration::from_millis(100);
const POLL_WAIT: Duration = Duration::from_millis(8);

pub struct Engine {
    scanner: Sender<Open>,
    scanning: bool,
    /// The nodes the last scan saw.
    listed: Option<HashSet<String>>,
    config: Arc<Config>,
    /// The devices found, each run by a thread of its own.
    devices: Vec<Handle>,
    next_key: u64,
    /// Each thread holds one, so that the engine can wait for them all to leave.
    done_tx: Option<Sender<()>>,
    done_rx: std::sync::mpsc::Receiver<()>,
    serial: u64,
    waiting: HashMap<u64, Waiting>,
    switching: std::collections::VecDeque<Switching>,
    answers: Vec<serde_json::Value>,
    hooks: Vec<Hook>,
    /// Nodes that could not be taken, so each is reported once rather than on every retry.
    refused: HashMap<String, Instant>,
    /// Set while the virtual input device cannot be made.
    no_output: bool,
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
    thumb_steps: Steps,
    /// The thumb wheel scrolling sideways, and the main wheel while the mouse reports it to us.
    sideways: Scaler,
    main_wheel: Scaler,
    last_scan: Option<Instant>,
    scan_ended: Option<Instant>,
    started: Instant,
    last_hooks: Option<Instant>,
    /// The input nodes as they were when every wanted hook was last in place.
    hooked: Option<hook::NodesStamp>,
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
    /// The button or key that last asked for the Actions Ring.
    pub ring_from: Option<&'static str>,
    /// The button or key holding the pointer effect on screen.
    spotlit: Option<&'static str>,
    /// Presses and releases of it not yet told to the app, in order: one turn of the loop may see both.
    spotlight: Vec<(bool, &'static str)>,
}

impl Engine {
    pub fn new(events: Sender<Message>) -> anyhow::Result<Self> {
        let (done_tx, done_rx) = channel();
        Ok(Engine {
            scanner: scanner(events.clone())?,
            scanning: false,
            listed: None,
            config: Arc::default(),
            devices: Vec::new(),
            next_key: 0,
            done_tx: Some(done_tx),
            done_rx,
            serial: 0,
            waiting: HashMap::new(),
            switching: Default::default(),
            answers: Vec::new(),
            hooks: Vec::new(),
            refused: HashMap::new(),
            no_output: false,
            rules: Arc::default(),
            key_rules: Arc::default(),
            output: None,
            pointer: None,
            events,
            gestures: HashMap::new(),
            pressed: HashMap::new(),
            scheduled_releases: Vec::new(),
            thumb_steps: Steps::default(),
            sideways: Scaler::default(),
            main_wheel: Scaler::default(),
            last_scan: None,
            scan_ended: None,
            started: Instant::now(),
            last_hooks: None,
            hooked: None,
            reported: None,
            receivers: None,
            last_receivers: None,
            listeners: Vec::new(),
            watchers: HashMap::new(),
            woken: Arc::default(),
            scan_wanted: false,
            seen: HashSet::new(),
            ring_from: None,
            spotlit: None,
            spotlight: Vec::new(),
        })
    }

    pub fn configure(&mut self, config: Config) {
        let old = std::mem::replace(&mut self.config, Arc::new(config));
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
        for device in &self.devices {
            let _ = device.tell.send(Command::Configure(self.config.clone()));
        }
        self.last_hooks = None;
    }

    /// How long the main loop should wait before its next tick.
    pub fn next_wait(&self) -> Duration {
        let heard = self.listeners.iter().all(|l| self.watchers.get(&l.path).is_some_and(Watcher::alive));
        let base = if !self.has_devices() {
            Duration::from_millis(250)
        } else if heard {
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

    pub fn has_devices(&self) -> bool {
        !self.devices.is_empty()
    }

    /// A wake has arrived; what comes from now on is to send another.
    pub fn woken(&mut self) {
        self.woken.store(false, Ordering::SeqCst);
    }

    /// Starts and stops watching as receivers come and go. Devices are watched by their own threads.
    fn watch(&mut self) {
        let wanted: HashSet<&str> = self.listeners.iter().map(|l| l.path.as_str()).collect();
        self.watchers.retain(|path, watcher| wanted.contains(path.as_str()) && watcher.alive());
        let new: Vec<&str> = wanted.into_iter().filter(|p| !self.watchers.contains_key(*p)).collect();
        if new.is_empty() {
            return;
        }
        let Ok(api) = crate::hid::api() else { return };
        for path in new {
            let (events, woken) = (self.events.clone(), self.woken.clone());
            match Watcher::start(&api, path, woken, move || {
                let _ = events.send(Message::Wake);
            }) {
                Ok(watcher) => {
                    self.watchers.insert(path.to_string(), watcher);
                }
                Err(e) => log::debug!("[engine] cannot watch {path}: {e}"),
            }
        }
    }

    /// One turn of the loop.
    pub fn tick(&mut self) {
        // A known device sees to itself; one that was away when last scanned is looked for at once.
        for listener in &self.listeners {
            for slot in listener.come_back() {
                let known = self.devices.iter_mut().find(|d| d.state.path == listener.path && d.state.dev_idx == slot);
                match known {
                    None => self.scan_wanted = true,
                    Some(device) => {
                        if let Some(reopen) = &mut device.stuck {
                            reopen.hurry(Instant::now());
                            self.scan_wanted = true;
                        }
                    }
                }
            }
        }
        if self.scan_wanted && !self.scanning {
            self.scan_wanted = false;
            self.last_scan = None;
        }
        let since = |t: Option<Instant>| t.map(|t| t.elapsed());
        // Linux hears of a device's return from the receiver or the new node.
        let away = !cfg!(target_os = "linux") && self.device_away();
        if !self.scanning && scan_due(self.started.elapsed(), since(self.last_scan), since(self.scan_ended), away) {
            self.last_scan = Some(Instant::now());
            let open = self.open_slots();
            self.scanning = self.scanner.send(open).is_ok();
        }
        self.flush_due_releases();
        if self.last_hooks.is_none_or(|t| t.elapsed() >= Duration::from_secs(2)) {
            self.drop_vanished();
            self.manage_hooks();
            self.watch();
        }
    }
}

/// How long the threads are given to give their devices back.
const LEAVE_WITHIN: Duration = Duration::from_secs(2);

/// A device's thread, and what it last said of the device.
struct Handle {
    key: u64,
    tell: Sender<Command>,
    state: DeviceState,
    /// Set once its thread has left a handle that answered nothing: when to open the node again.
    stuck: Option<Reopen>,
    /// The wait carried over from the handle before, until this one hears something.
    reopen: Option<Reopen>,
}

impl Drop for Engine {
    fn drop(&mut self) {
        self.release_all_pressed();
        for device in &self.devices {
            let _ = device.tell.send(Command::Stop);
        }
        // Each thread drops its end as it leaves; one stuck on its device is left behind.
        self.done_tx = None;
        let until = Instant::now() + LEAVE_WITHIN;
        while self.done_rx.recv_timeout(until.saturating_duration_since(Instant::now())).is_ok() {}
    }
}

fn same_device(a: &DeviceState, b: &DeviceState) -> bool {
    if !a.report.id.is_empty() && !b.report.id.is_empty() {
        a.report.id == b.report.id
    } else {
        a.path == b.path && a.dev_idx == b.dev_idx
    }
}

#[cfg(all(test, target_os = "macos"))]
mod audit_tests;
#[cfg(test)]
mod tests;

/// The whole path on real input devices: a made-up mouse is grabbed, remapped and replayed, and the result is
/// read from the virtual device with a grab of its own, so none of it reaches the desktop.
/// Needs /dev/uinput: `cargo test -- --ignored --test-threads=1`.
#[cfg(all(test, target_os = "linux"))]
mod live;
#[cfg(test)]
mod retry_tests;
#[cfg(test)]
mod worker_tests;
