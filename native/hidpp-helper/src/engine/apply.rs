//! Writes the settings to the devices and works out what the input hooks are to take.

use super::*;

pub fn rules_for(config: &Config) -> Rules {
    let m = &config.mouse;
    let mut rules = Rules {
        invert_wheel: m.invert_scroll,
        invert_thumb: m.invert_thumb,
        scroll: m.scroll,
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

/// Writes the configured settings to one device. With `old`, only what changed. True when something did not
/// take, and is worth trying again.
pub(super) fn write_settings(client: &mut HidppClient, config: &Config, old: Option<&Config>) -> bool {
    // One that is asleep or on another computer refuses every write. All of it is written again when the
    // device is heard from, so nothing is lost by waiting for that.
    if !client.reachable() {
        return false;
    }
    let mut failed = false;
    let mut report = |what: &str, result: anyhow::Result<()>| {
        if let Err(e) = result {
            log::warn!("[engine] {what}: {e}");
            failed = true;
        }
    };
    if client.is_mouse() {
        let m = &config.mouse;
        if let Some(dpi) = m.dpi.filter(|_| old.is_none_or(|o| o.mouse.dpi != m.dpi)) {
            report("DPI", client.set_dpi(dpi));
        }
        if let Some(ss) = m.smart_shift.filter(|_| old.is_none_or(|o| o.mouse.smart_shift != m.smart_shift)) {
            if client.has_smart_shift() {
                report("SmartShift", client.set_smart_shift(ss.mode, ss.threshold));
            }
        }
    }
    for (what, result) in write_buttons(client, config) {
        report(what, result);
    }
    if !client.is_mouse() {
        let disabled = config.keyboard.disabled.as_ref();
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
    failed
}

/// Without Accessibility macOS drops what the app sends, so a control is taken only where nothing has to be
/// sent in its place. Of the wheels, only which way they turn is written.
#[cfg(target_os = "macos")]
pub(super) fn write_unsent_buttons(
    client: &mut HidppClient,
    config: &Config,
) -> Vec<(&'static str, anyhow::Result<()>)> {
    let unsent = |action: &str| {
        matches!(
            output(action),
            Some(
                Action::Ring | Action::Command(_) | Action::Backlight(_) | Action::ToggleSmartShift | Action::Spotlight
            )
        )
    };
    if !client.is_mouse() {
        let keys = &config.keyboard.keys;
        let wanted: Vec<u16> = HIDPP_KEYS
            .iter()
            .filter(|(id, _)| keys.get(*id).is_some_and(|action| unsent(action)))
            .map(|(_, cid)| *cid)
            .collect();
        return vec![("keys", client.set_key_diversion(&wanted))];
    }
    let buttons = &config.mouse.buttons;
    let taken = |name: &str| matches!(buttons.get(name), Some(Binding::Action { action }) if unsent(action));
    let mut done = vec![("buttons", client.set_diversion(taken("gesture"), taken("shift")))];
    let wanted: Vec<(u16, bool)> =
        buttons.keys().filter(|name| taken(name)).filter_map(|name| Some((button_control(name)?, false))).collect();
    done.push(("buttons", client.set_mouse_buttons(&wanted)));
    if client.thumb_idx.is_some() {
        done.push(("thumb wheel", client.set_thumb_wheel(false, config.mouse.invert_thumb)));
    }
    if client.wheel_idx.is_some() {
        done.push(("scroll wheel", client.set_wheel(false, config.mouse.invert_scroll)));
    }
    done
}

/// Has the device hand over the buttons or keys the settings give an action of ours.
fn write_buttons(client: &mut HidppClient, config: &Config) -> Vec<(&'static str, anyhow::Result<()>)> {
    #[cfg(target_os = "macos")]
    if !crate::platform::permission::may_send() {
        return write_unsent_buttons(client, config);
    }
    if !client.is_mouse() {
        let keys = &config.keyboard.keys;
        let wanted: Vec<u16> =
            HIDPP_KEYS.iter().filter(|(id, _)| keys.contains_key(*id)).map(|(_, cid)| *cid).collect();
        return vec![("keys", client.set_key_diversion(&wanted))];
    }
    let buttons = &config.mouse.buttons;
    let (gesture, mode_shift) = (buttons.contains_key("gesture"), buttons.contains_key("shift"));
    let mut done = vec![("buttons", client.set_diversion(gesture, mode_shift))];
    let m = &config.mouse;
    // The thumb wheel is read through HID++ on every system, which is seven times finer than its plain input.
    if client.thumb_idx.is_some() {
        let take = m.thumbwheel.is_some() || m.thumb_speed.is_some();
        // Left alone, Linux reverses the wheel on the way through instead.
        let reverse = m.invert_thumb && (take || !cfg!(target_os = "linux"));
        done.push(("thumb wheel", client.set_thumb_wheel(take, reverse)));
    }
    if !cfg!(target_os = "linux") {
        let wanted: Vec<(u16, bool)> = buttons
            .iter()
            .filter_map(|(name, b)| Some((button_control(name)?, matches!(b, Binding::Gestures { .. }))))
            .collect();
        done.push(("buttons", client.set_mouse_buttons(&wanted)));
        // Linux scales and reverses the main wheel on the way through; here the mouse reports it to us, or
        // reverses it itself.
        if client.wheel_idx.is_some() {
            done.push(("scroll wheel", client.set_wheel(m.scroll.is_some(), m.invert_scroll)));
        }
    }
    done
}

/// Makes sure the device still hands over what the settings take, and takes again what it does not.
pub(super) fn enforce_buttons(client: &mut HidppClient, config: &Config) {
    if !client.reachable() {
        return;
    }
    client.check_diversions();
    for (what, result) in write_buttons(client, config) {
        if let Err(e) = result {
            log::warn!("[engine] {what}: {e}");
        }
    }
}
