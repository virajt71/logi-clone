//! Writes the settings to the devices and works out what the input hooks are to take.

use super::*;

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

pub fn key_rules_for(config: &Config) -> Rules {
    let taken =
        SOFTWARE_KEYS.iter().filter(|k| config.keyboard.keys.contains_key(**k)).filter_map(|k| evdev_code(k)).collect();
    Rules { taken, ..Rules::default() }
}

/// The evdev code of a button the mouse reports itself; the other two are read over HID++.
pub(super) fn evdev_code(button: &str) -> Option<u16> {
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

impl Engine {
    /// Writes the configured settings to one device. With `old`, only what changed.
    pub(super) fn apply(&mut self, i: usize, old: Option<&Config>) {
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
}
