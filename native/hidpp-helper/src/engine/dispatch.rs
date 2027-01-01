//! Acts on what the buttons, keys and wheels do.

use super::*;
use crate::scroll::{self, Wheel};

/// Starts a program and collects it when it ends, without waiting here.
fn run_program(argv: &[String]) {
    // A test run opens nothing.
    #[cfg(all(test, target_os = "macos"))]
    crate::inject::recorded::note(crate::inject::recorded::Sent::Run(argv.to_vec()));
    if cfg!(all(test, target_os = "macos")) {
        return;
    }
    let Some((program, args)) = argv.split_first() else { return };
    match std::process::Command::new(program).args(args).spawn() {
        Ok(mut child) => {
            std::thread::spawn(move || child.wait());
        }
        Err(e) => log::warn!("[engine] could not start {program}: {e}"),
    }
}

pub(super) fn button_of(code: u16) -> Option<&'static str> {
    ["middle", "back", "forward"].into_iter().chain(SOFTWARE_KEYS).find(|b| evdev_code(b) == Some(code))
}

/// The id the engine knows a configured keyboard key by.
pub(super) fn key_id(name: &str) -> Option<&'static str> {
    HIDPP_KEYS.iter().map(|(id, _)| *id).chain(SOFTWARE_KEYS).find(|id| *id == name)
}

/// How long a tapped key combination stays pressed before its scheduled release.
pub(super) const TAP_HOLD: Duration = Duration::from_millis(30);

impl Engine {
    /// Takes in what a device's thread says. Returns true when Actions Ring should open.
    pub fn on_device(&mut self, key: u64, from: FromDevice) -> bool {
        match from {
            FromDevice::State(state) => {
                if let Some(device) = self.devices.iter_mut().find(|d| d.key == key) {
                    if device.state.product_ids != state.product_ids {
                        self.last_hooks = None;
                    }
                    device.state = *state;
                    if device.state.answering {
                        device.reopen = None;
                    }
                    if !device.state.report.id.is_empty() {
                        self.seen.insert(device.state.report.id.clone());
                    }
                }
                false
            }
            FromDevice::Event(event) => {
                let Some(mouse) = self.devices.iter().find(|d| d.key == key).map(|d| d.state.is_mouse()) else {
                    return false;
                };
                self.on_hidpp(mouse, event)
            }
            FromDevice::Done { serial, result } => {
                let unpaired = result.is_ok() && self.is_removal(serial);
                let unit = self.devices.iter().find(|d| d.key == key).map(|d| d.state.report.id.clone());
                self.done(key, serial, result);
                if unpaired {
                    if let Some(unit) = unit {
                        self.seen.remove(&unit);
                    }
                    self.forget(key);
                }
                false
            }
            FromDevice::Stuck => {
                let had_mouse = self.devices.iter().any(|d| d.state.is_mouse() && d.stuck.is_none());
                let had_keyboard = self.devices.iter().any(|d| !d.state.is_mouse() && d.stuck.is_none());
                if let Some(device) = self.devices.iter_mut().find(|d| d.key == key) {
                    device.stuck = Some(device.reopen.take().unwrap_or_else(|| Reopen::new(Instant::now())));
                    // Kept in the list, as away, until it can be opened again.
                    device.state.report.online = false;
                    device.state.report.battery = None;
                }
                self.give_up_on(key);
                let has_mouse = self.devices.iter().any(|d| d.state.is_mouse() && d.stuck.is_none());
                let has_keyboard = self.devices.iter().any(|d| !d.state.is_mouse() && d.stuck.is_none());
                self.release_lost(had_mouse && !has_mouse, had_keyboard && !has_keyboard);
                false
            }
            FromDevice::Closed => {
                self.forget(key);
                false
            }
        }
    }

    pub(super) fn on_hidpp(&mut self, mouse: bool, event: HidppEvent) -> bool {
        match event {
            HidppEvent::GestureDown => self.press("gesture", true),
            HidppEvent::GestureUp => self.press("gesture", false),
            HidppEvent::GestureMove { dx, dy } => self.motion(Some("gesture"), dx.into(), dy.into()),
            HidppEvent::ButtonMove { dx, dy } => self.motion(None, dx.into(), dy.into()),
            HidppEvent::Thumb(units) => self.thumb(units),
            HidppEvent::Wheel(units) => self.wheel(units),
            // Other actions are a tap; only the pointer effect lasts as long as the button is down.
            HidppEvent::ModeShiftDown => {
                let ring = self.press("shift", true);
                self.spotlit != Some("shift") && self.press("shift", false) || ring
            }
            HidppEvent::ModeShiftUp => self.spotlit == Some("shift") && self.press("shift", false),
            HidppEvent::Reconnected => {
                // Its release will not be reported.
                if self.spotlit.is_some_and(|id| key_id(id).is_none() == mouse) {
                    self.release_spotlight();
                }
                false
            }
            HidppEvent::Key { id, down } => self.press(id, down),
            // The device's own thread deals with these.
            HidppEvent::BacklightChanged | HidppEvent::Battery(_) => false,
        }
    }

    /// Lets go of what the last mouse or keyboard to leave was holding down.
    pub(super) fn release_lost(&mut self, mouse: bool, keyboard: bool) {
        if !mouse && !keyboard {
            return;
        }
        if self.spotlit.is_some_and(|id| if key_id(id).is_some() { keyboard } else { mouse }) {
            self.release_spotlight();
        }
        let held: Vec<&'static str> =
            self.pressed.keys().copied().filter(|id| if key_id(id).is_some() { keyboard } else { mouse }).collect();
        for id in held {
            if let Some(key) = self.pressed.remove(id) {
                if let Some(out) = self.output.clone() {
                    inject::key(&out, key, false);
                }
            }
        }
    }

    pub fn on_hook(&mut self, event: HookEvent) -> bool {
        match event {
            HookEvent::Button { key, down } => button_of(key).is_some_and(|b| self.press(b, down)),
            HookEvent::Motion { dx, dy } => self.motion(None, dx, dy),
            // Where the mouse cannot be asked for its thumb wheel, the notches of its plain input.
            HookEvent::Thumb(ticks) => self.thumb(ticks * NOTCH),
        }
    }

    pub(super) fn press(&mut self, button: &'static str, down: bool) -> bool {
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

    pub(super) fn release_spotlight(&mut self) {
        if let Some(button) = self.spotlit.take() {
            self.spotlight.push((false, button));
        }
    }

    /// What has happened to the pointer effect since last asked: down or up, and which control did it.
    pub fn take_spotlight(&mut self) -> Vec<(bool, &'static str)> {
        std::mem::take(&mut self.spotlight)
    }

    pub(super) fn ring_from_control(&mut self, ring: bool, control: &'static str) -> bool {
        if ring {
            self.ring_from = Some(control);
        }
        ring
    }

    /// Movement for one button's gesture, or for whichever mouse button is gesturing.
    pub(super) fn motion(&mut self, button: Option<&'static str>, dx: i32, dy: i32) -> bool {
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

    /// The thumb wheel turned, in 120ths of a notch: its action is run, or it scrolls sideways at its speed.
    pub(super) fn thumb(&mut self, units: i32) -> bool {
        log::debug!("[engine] thumb wheel {units}");
        let speed = self.config.mouse.thumb_speed.unwrap_or(50);
        let Some(wheel) = self.config.mouse.thumbwheel.clone() else {
            let settings = Wheel { speed, acceleration: false, smooth: true };
            let turned = self.sideways.feed(units, Instant::now(), settings);
            if let Some(out) = self.output() {
                inject::sideways(&out, turned.fine, turned.notches);
            }
            return false;
        };
        let action = if units > 0 { wheel.right } else { wheel.left };
        let goes = self.thumb_steps.feed(units, scroll::step(&action, speed));
        // Each must be run, so none is skipped once one has asked for the ring.
        (0..goes).fold(false, |ring, _| self.run(&action, None) || ring)
    }

    /// The main wheel turned while the mouse reports it to us, which only Windows has it do.
    pub(super) fn wheel(&mut self, units: i32) -> bool {
        let Some(settings) = self.config.mouse.scroll else { return false };
        let units = if self.config.mouse.invert_scroll { -units } else { units };
        let turned = self.main_wheel.feed(units, Instant::now(), settings);
        if let Some(out) = self.output() {
            inject::scroll(&out, turned.fine, turned.notches);
        }
        false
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
            Action::Command(argv) => run_program(&argv),
            Action::Backlight(step) => {
                for device in self.devices.iter().filter(|d| d.state.has_backlight) {
                    let _ = device.tell.send(Command::StepBacklight(step));
                }
            }
            Action::ToggleSmartShift => {
                for device in self.devices.iter().filter(|d| d.state.has_smart_shift) {
                    let _ = device.tell.send(Command::ToggleSmartShift);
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

    pub(super) fn release_all_pressed(&mut self) {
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
    pub(super) fn release_tapped(&mut self) {
        let Some(out) = &self.output else { return };
        for (_, combo) in self.scheduled_releases.drain(..) {
            inject::release_combo(out, &combo);
        }
    }

    pub(super) fn flush_due_releases(&mut self) {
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
}
