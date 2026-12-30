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

mod apply;
mod dispatch;
mod hooks;
mod report;
mod requests;
mod scan;

use apply::*;
pub use apply::{key_rules_for, rules_for};
use dispatch::*;
pub use report::DeviceReport;
use scan::*;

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
mod tests;

/// The whole path on real input devices: a made-up mouse is grabbed, remapped and replayed, and the result is
/// read from the virtual device with a grab of its own, so none of it reaches the desktop.
/// Needs /dev/uinput: `cargo test -- --ignored --test-threads=1`.
#[cfg(all(test, target_os = "linux"))]
mod live;
