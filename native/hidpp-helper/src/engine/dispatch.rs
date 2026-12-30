//! Acts on what the buttons, keys and wheels do.

use super::*;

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
    pub(super) fn on_hidpp(&mut self, i: usize, event: HidppEvent) -> bool {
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

    pub(super) fn thumb(&mut self, ticks: i32) -> bool {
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

    pub(super) fn step_backlight(&mut self, step: i8) {
        let now = self.clients.iter().filter_map(|c| c.keyboard.as_ref()?.backlight.as_ref()).next();
        let Some(now) = now else { return };
        let level = now.level.saturating_add_signed(step).min(now.levels.saturating_sub(1));
        let _ = self.set_backlight(&BacklightPatch { level: Some(level), ..Default::default() });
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
