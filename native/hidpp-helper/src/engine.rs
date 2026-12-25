//! Owns the devices: finds them, applies the configuration and acts on their events.

use crate::actions::{output, Output as Action};
use crate::config::{Binding, Config};
use crate::gesture::{Direction, Gesture};
use crate::hidpp::{device, BatteryReading, HidppClient, HidppEvent};
use crate::hook::{self, Hook, HookEvent, Rules};
use crate::inject;
use crate::Message;
use evdev::Key;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const SCAN_EVERY: Duration = Duration::from_secs(10);
const BATTERY_EVERY: Duration = Duration::from_secs(300);

#[derive(Serialize, PartialEq, Clone)]
pub struct DeviceReport {
    pub name: String,
    pub kind: &'static str,
    pub battery: Option<BatteryReading>,
}

/// The device slots already open, which a scan leaves alone.
type Open = Vec<(String, u8)>;

/// Probes every node for devices that are not open yet.
fn find(api: &mut hidapi::HidApi, open: &Open) -> Vec<HidppClient> {
    if let Err(e) = api.refresh_devices() {
        log::warn!("[engine] could not list devices: {e}");
        return Vec::new();
    }
    let mut found = Vec::new();
    for info in device::hidpp_nodes(api) {
        let path = info.path().to_string_lossy();
        let skip: Vec<u8> = open.iter().filter(|(p, _)| *p == path).map(|(_, slot)| *slot).collect();
        for mut client in device::open_node(api, &info, &skip) {
            client.battery = client.read_battery();
            found.push(client);
        }
    }
    found
}

/// Scanning can wait seconds on a sleeping device, so it has a thread of its own.
fn scanner(events: Sender<Message>) -> anyhow::Result<Sender<Open>> {
    let mut api = hidapi::HidApi::new()?;
    let (ask, asked) = channel::<Open>();
    std::thread::Builder::new().name("scan".into()).spawn(move || {
        for open in asked {
            if events.send(Message::Found(find(&mut api, &open))).is_err() {
                break;
            }
        }
    })?;
    Ok(ask)
}

pub struct Engine {
    scanner: Sender<Open>,
    scanning: bool,
    config: Config,
    clients: Vec<HidppClient>,
    hooks: Vec<Hook>,
    rules: Arc<Mutex<Rules>>,
    output: Option<inject::Output>,
    events: Sender<Message>,
    /// Gesture in progress per physical button.
    gestures: HashMap<&'static str, Gesture>,
    /// Mouse buttons being held down on the virtual device, per physical button.
    pressed: HashMap<&'static str, Key>,
    last_thumb: Option<Instant>,
    last_scan: Option<Instant>,
    last_hooks: Option<Instant>,
    last_battery: Instant,
    last_retry: Instant,
    reported: Option<Vec<DeviceReport>>,
}

/// The evdev code of a button the mouse reports itself; the other two are read over HID++.
fn evdev_code(button: &str) -> Option<u16> {
    match button {
        "middle" => Some(Key::BTN_MIDDLE.0),
        "back" => Some(Key::BTN_SIDE.0),
        "forward" => Some(Key::BTN_EXTRA.0),
        _ => None,
    }
}

fn button_of(code: u16) -> Option<&'static str> {
    ["middle", "back", "forward"].into_iter().find(|b| evdev_code(b) == Some(code))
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
            rules: Arc::default(),
            output: None,
            events,
            gestures: HashMap::new(),
            pressed: HashMap::new(),
            last_thumb: None,
            last_scan: None,
            last_hooks: None,
            last_battery: Instant::now(),
            last_retry: Instant::now(),
            reported: None,
        })
    }

    pub fn configure(&mut self, config: Config) {
        let old = std::mem::replace(&mut self.config, config);
        *self.rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner) = rules_for(&self.config);
        for i in 0..self.clients.len() {
            self.clients[i].retries = 0;
            self.apply(i, Some(&old));
        }
        self.last_hooks = None;
    }

    /// Writes the configured settings to one device. With `old`, only what changed.
    fn apply(&mut self, i: usize, old: Option<&Config>) {
        let retrying = old.is_none() && self.clients[i].retries > 0;
        let client = &mut self.clients[i];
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
        }
        let k = &self.config.keyboard;
        if let Some(bl) = k.backlight.filter(|_| old.is_none_or(|o| o.keyboard.backlight != k.backlight)) {
            if client.has_backlight() {
                report("backlight", client.set_backlight(bl.on, bl.effect));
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

    /// One turn of the loop. Returns true when Actions Ring should open.
    pub fn tick(&mut self) -> bool {
        if !self.scanning && self.last_scan.is_none_or(|t| t.elapsed() >= SCAN_EVERY) {
            self.last_scan = Some(Instant::now());
            self.scanning = self.scanner.send(self.open_slots()).is_ok();
        }
        let mut ring = false;
        for i in 0..self.clients.len() {
            for event in self.clients[i].poll_events(1) {
                ring |= self.on_hidpp(i, event);
            }
        }
        self.clients.retain(HidppClient::is_connected);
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
        }
        if self.last_battery.elapsed() >= BATTERY_EVERY {
            self.last_battery = Instant::now();
            for client in &mut self.clients {
                client.battery = client.read_battery().or(client.battery.take());
            }
        }
        ring
    }

    fn open_slots(&self) -> Open {
        self.clients.iter().map(|c| (c.path.clone(), c.dev_idx)).collect()
    }

    /// Takes in what a scan found. Devices are matched by unit id, as one can be reached through two nodes.
    pub fn add(&mut self, found: Vec<HidppClient>) {
        self.scanning = false;
        for client in found {
            let known = self.clients.iter().any(|c| !c.unit_id.is_empty() && c.unit_id == client.unit_id);
            if known {
                continue;
            }
            log::info!("[engine] found {} (slot {})", client.name, client.dev_idx);
            self.clients.push(client);
            let i = self.clients.len() - 1;
            self.apply(i, None);
            self.last_hooks = None;
        }
    }

    /// One scan, waited for. Used by `--probe`.
    pub fn scan_now(&mut self) -> anyhow::Result<()> {
        let found = find(&mut hidapi::HidApi::new()?, &self.open_slots());
        self.add(found);
        Ok(())
    }

    fn manage_hooks(&mut self) {
        self.last_hooks = Some(Instant::now());
        let needed = self.rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner).needs_grab();
        let products: HashSet<u16> =
            self.clients.iter().filter(|c| c.is_mouse()).flat_map(|c| c.product_ids.iter().copied()).collect();
        let paths = if needed && !products.is_empty() { hook::mice(&products) } else { Vec::new() };
        self.hooks.retain(|h| h.is_running() && paths.contains(&h.path));
        for path in paths {
            if self.hooks.iter().any(|h| h.path == path) {
                continue;
            }
            let Some(out) = self.output() else { return };
            match Hook::start(path, self.rules.clone(), out, self.events.clone()) {
                Ok(h) => {
                    log::info!("[engine] remapping {}", h.path);
                    self.hooks.push(h);
                }
                Err(e) => log::warn!("[engine] mouse not remapped: {e:#}"),
            }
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
            HidppEvent::ModeShiftDown => {
                let ring = self.press("shift", true);
                self.press("shift", false) || ring
            }
            HidppEvent::Reconnected => {
                let client = &mut self.clients[i];
                // The device has forgotten them, so they must be written again.
                client.gesture_diverted = false;
                client.mode_shift_diverted = false;
                self.apply(i, None);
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
        if !down {
            if let Some(key) = self.pressed.remove(button) {
                if let Some(out) = self.output() {
                    inject::key(&out, key, false);
                }
            }
        }
        match self.config.mouse.buttons.get(button).cloned() {
            Some(Binding::Action { action }) if down => self.run(&action, Some(button)),
            Some(Binding::Gestures { gestures }) if down => {
                log::debug!("[engine] gesture on {button}: {gestures:?}");
                self.gestures.insert(button, Gesture::default());
                false
            }
            Some(Binding::Gestures { gestures }) => {
                let click = self.gestures.remove(button).is_some_and(|g| g.is_click());
                click && self.run(&gestures.click, None)
            }
            _ => false,
        }
    }

    /// Movement for one button's gesture, or for whichever mouse button is gesturing.
    fn motion(&mut self, button: Option<&'static str>, dx: i32, dy: i32) -> bool {
        let found = self
            .gestures
            .iter_mut()
            .find(|(b, _)| button.map_or(**b != "gesture", |wanted| wanted == **b));
        let Some((&button, gesture)) = found else { return false };
        let Some(direction) = gesture.motion(dx, dy) else { return false };
        let Some(Binding::Gestures { gestures }) = self.config.mouse.buttons.get(button) else { return false };
        let action = match direction {
            Direction::Left => &gestures.left,
            Direction::Right => &gestures.right,
            Direction::Up => &gestures.up,
            Direction::Down => &gestures.down,
        }
        .clone();
        self.run(&action, None)
    }

    fn thumb(&mut self, ticks: i32) -> bool {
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
    fn run(&mut self, id: &str, holder: Option<&'static str>) -> bool {
        let Some(action) = output(id) else {
            log::warn!("[engine] unknown action {id}");
            return false;
        };
        match action {
            Action::Ring => return true,
            Action::Nothing => {}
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
                if let Some(out) = self.output() {
                    inject::tap(&out, &keys);
                }
            }
            Action::Mouse(key) => {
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

    /// The device list, when it differs from the last one returned.
    pub fn changed_report(&mut self) -> Option<Vec<DeviceReport>> {
        let now: Vec<DeviceReport> = self
            .clients
            .iter()
            .map(|c| DeviceReport {
                name: c.name.clone(),
                kind: if c.is_mouse() { "mouse" } else { "keyboard" },
                battery: c.battery.clone(),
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
                    "dpi": c.read_dpi(),
                    "smartShift": c.read_smart_shift(),
                    "backlight": c.read_backlight(),
                })
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config(json: &str) -> Config {
        serde_json::from_str(json).unwrap()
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
        let c = config(r#"{"mouse":{"buttons":{"back":{"gestures":{"left":"copy","right":"paste","up":"none","down":"none","click":"undo"}}}}}"#);
        let rules = rules_for(&c);
        assert!(rules.needs_grab());
        assert!(rules.taken.contains(&Key::BTN_SIDE.0) && rules.gestures.contains(&Key::BTN_SIDE.0));
    }
}
