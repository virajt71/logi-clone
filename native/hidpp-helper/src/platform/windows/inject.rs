//! Actions go out through SendInput. There is no device to create, unlike uinput.

use crate::keys::Key;
use anyhow::Result;
use std::mem::size_of;
use std::os::windows::process::CommandExt;
use windows_sys::Win32::System::Shutdown::LockWorkStation;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::*;
use windows_sys::Win32::UI::WindowsAndMessaging::{XBUTTON1, XBUTTON2};

/// Marks input as ours.
pub const SIGNATURE: usize = 0x4C4F_4749;

#[derive(Clone)]
pub struct Output;

pub fn create() -> Result<Output> {
    Ok(Output)
}

/// The virtual key for a code, and whether it is one of the "extended" keys.
pub fn virtual_key(key: Key) -> Option<(u16, bool)> {
    const LETTERS: [(u16, &str); 3] = [(16, "QWERTYUIOP"), (30, "ASDFGHJKL"), (44, "ZXCVBNM")];
    for (first, row) in LETTERS {
        if let Some(&letter) = key.0.checked_sub(first).and_then(|i| row.as_bytes().get(usize::from(i))) {
            return Some((letter.into(), false));
        }
    }
    let plain = |vk: VIRTUAL_KEY| Some((vk, false));
    let extended = |vk: VIRTUAL_KEY| Some((vk, true));
    match key.0 {
        2..=10 => plain(u16::from(b'1') + key.0 - 2),
        11 => plain(u16::from(b'0')),
        59..=68 => plain(VK_F1 + key.0 - 59),
        87 => plain(VK_F11),
        88 => plain(VK_F12),
        _ => match key {
            Key::KEY_ESC => plain(VK_ESCAPE),
            Key::KEY_MINUS => plain(VK_OEM_MINUS),
            Key::KEY_EQUAL => plain(VK_OEM_PLUS),
            Key::KEY_BACKSPACE => plain(VK_BACK),
            Key::KEY_TAB => plain(VK_TAB),
            Key::KEY_LEFTBRACE => plain(VK_OEM_4),
            Key::KEY_RIGHTBRACE => plain(VK_OEM_6),
            Key::KEY_ENTER => plain(VK_RETURN),
            Key::KEY_LEFTCTRL => plain(VK_LCONTROL),
            Key::KEY_SEMICOLON => plain(VK_OEM_1),
            Key::KEY_APOSTROPHE => plain(VK_OEM_7),
            Key::KEY_GRAVE => plain(VK_OEM_3),
            Key::KEY_LEFTSHIFT => plain(VK_LSHIFT),
            Key::KEY_BACKSLASH => plain(VK_OEM_5),
            Key::KEY_COMMA => plain(VK_OEM_COMMA),
            Key::KEY_DOT => plain(VK_OEM_PERIOD),
            Key::KEY_SLASH => plain(VK_OEM_2),
            Key::KEY_LEFTALT => plain(VK_LMENU),
            Key::KEY_SPACE => plain(VK_SPACE),
            Key::KEY_CAPSLOCK => plain(VK_CAPITAL),
            Key::KEY_RIGHTCTRL => extended(VK_RCONTROL),
            Key::KEY_SYSRQ => extended(VK_SNAPSHOT),
            Key::KEY_HOME => extended(VK_HOME),
            Key::KEY_UP => extended(VK_UP),
            Key::KEY_PAGEUP => extended(VK_PRIOR),
            Key::KEY_LEFT => extended(VK_LEFT),
            Key::KEY_RIGHT => extended(VK_RIGHT),
            Key::KEY_END => extended(VK_END),
            Key::KEY_DOWN => extended(VK_DOWN),
            Key::KEY_PAGEDOWN => extended(VK_NEXT),
            Key::KEY_INSERT => extended(VK_INSERT),
            Key::KEY_DELETE => extended(VK_DELETE),
            Key::KEY_MUTE => extended(VK_VOLUME_MUTE),
            Key::KEY_VOLUMEDOWN => extended(VK_VOLUME_DOWN),
            Key::KEY_VOLUMEUP => extended(VK_VOLUME_UP),
            Key::KEY_LEFTMETA => extended(VK_LWIN),
            Key::KEY_COMPOSE => extended(VK_APPS),
            Key::KEY_CALC => extended(VK_LAUNCH_APP2),
            Key::KEY_NEXTSONG => extended(VK_MEDIA_NEXT_TRACK),
            Key::KEY_PLAYPAUSE => extended(VK_MEDIA_PLAY_PAUSE),
            Key::KEY_PREVIOUSSONG => extended(VK_MEDIA_PREV_TRACK),
            Key::KEY_STOPCD => extended(VK_MEDIA_STOP),
            _ => None,
        },
    }
}

fn keyboard(vk: u16, extended: bool, down: bool) -> INPUT {
    let mut flags = if extended { KEYEVENTF_EXTENDEDKEY } else { 0 };
    if !down {
        flags |= KEYEVENTF_KEYUP;
    }
    // SAFETY: only reads the current layout.
    let scan = unsafe { MapVirtualKeyW(vk.into(), MAPVK_VK_TO_VSC) } as u16;
    let ki = KEYBDINPUT { wVk: vk, wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: SIGNATURE };
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki } }
}

fn button(key: Key, down: bool) -> Option<INPUT> {
    let (flags, data) = match key {
        Key::BTN_LEFT => (if down { MOUSEEVENTF_LEFTDOWN } else { MOUSEEVENTF_LEFTUP }, 0),
        Key::BTN_RIGHT => (if down { MOUSEEVENTF_RIGHTDOWN } else { MOUSEEVENTF_RIGHTUP }, 0),
        Key::BTN_MIDDLE => (if down { MOUSEEVENTF_MIDDLEDOWN } else { MOUSEEVENTF_MIDDLEUP }, 0),
        Key::BTN_SIDE => (if down { MOUSEEVENTF_XDOWN } else { MOUSEEVENTF_XUP }, XBUTTON1),
        Key::BTN_EXTRA => (if down { MOUSEEVENTF_XDOWN } else { MOUSEEVENTF_XUP }, XBUTTON2),
        _ => return None,
    };
    let mi = MOUSEINPUT { dx: 0, dy: 0, mouseData: data.into(), dwFlags: flags, time: 0, dwExtraInfo: SIGNATURE };
    Some(INPUT { r#type: INPUT_MOUSE, Anonymous: INPUT_0 { mi } })
}

/// The screen's own brightness has no key on Windows. This reaches built-in panels, not most monitors.
fn step_brightness(step: i32) {
    const NO_WINDOW: u32 = 0x0800_0000;
    let script = format!(
        "$m='root/WMI';$now=(Get-CimInstance -Namespace $m WmiMonitorBrightness).CurrentBrightness;\
         $to=[Math]::Min(100,[Math]::Max(0,$now+({step})));\
         Get-CimInstance -Namespace $m WmiMonitorBrightnessMethods|\
         Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{{Timeout=1;Brightness=$to}}"
    );
    let started = std::process::Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", &script])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .creation_flags(NO_WINDOW)
        .spawn();
    if let Err(e) = started {
        log::warn!("[input] could not change the brightness: {e}");
    }
}

fn send(inputs: &[INPUT]) {
    if inputs.is_empty() {
        return;
    }
    // SAFETY: the slice is valid for the length given.
    let sent = unsafe { SendInput(inputs.len() as u32, inputs.as_ptr(), size_of::<INPUT>() as i32) };
    if sent as usize != inputs.len() {
        // Windows refuses input aimed at a window running as administrator.
        log::warn!("[input] Windows refused the input: {}", std::io::Error::last_os_error());
    }
}

fn input(code: Key, down: bool) -> Option<INPUT> {
    match code {
        Key::KEY_BRIGHTNESSUP | Key::KEY_BRIGHTNESSDOWN => {
            if down {
                step_brightness(if code == Key::KEY_BRIGHTNESSUP { 10 } else { -10 });
            }
            None
        }
        // No key mutes the microphone everywhere; this is Windows 11's own shortcut for calls.
        Key::KEY_MICMUTE => {
            if down {
                let combo = [VK_LWIN, VK_LMENU, u16::from(b'K')];
                send(&combo.map(|vk| keyboard(vk, vk == VK_LWIN, true)));
                send(&combo.map(|vk| keyboard(vk, vk == VK_LWIN, false)));
            }
            None
        }
        _ => button(code, down).or_else(|| virtual_key(code).map(|(vk, ext)| keyboard(vk, ext, down))),
    }
}

pub fn key(_: &Output, code: Key, down: bool) {
    send(&input(code, down).into_iter().collect::<Vec<_>>());
}

/// Windows counts in the same 120ths, and makes notches of them itself where a program wants those.
pub fn scroll(_: &Output, fine: i32, _notches: i32) {
    turn(MOUSEEVENTF_WHEEL, fine);
}

pub fn sideways(_: &Output, fine: i32, _notches: i32) {
    turn(MOUSEEVENTF_HWHEEL, fine);
}

fn turn(flags: u32, amount: i32) {
    if amount != 0 {
        // A turn the other way is a negative number in an unsigned field.
        let mi = MOUSEINPUT { dx: 0, dy: 0, mouseData: amount as u32, dwFlags: flags, time: 0, dwExtraInfo: SIGNATURE };
        send(&[INPUT { r#type: INPUT_MOUSE, Anonymous: INPUT_0 { mi } }]);
    }
}

/// Presses a key combination and returns the keys in release order so callers can release without blocking.
pub fn press_combo(_: &Output, keys: &[Key]) -> Vec<Key> {
    // Win+L is reserved by Windows and cannot be typed for the user.
    if keys == [Key::KEY_LEFTMETA, Key::KEY_L] {
        // SAFETY: takes no arguments.
        if unsafe { LockWorkStation() } == 0 {
            log::warn!("[input] could not lock: {}", std::io::Error::last_os_error());
        }
        return Vec::new();
    }
    send(&keys.iter().filter_map(|&k| input(k, true)).collect::<Vec<_>>());
    keys.iter().rev().copied().collect()
}

/// Releases keys previously pressed by `press_combo`.
pub fn release_combo(_: &Output, keys: &[Key]) {
    send(&keys.iter().filter_map(|&k| input(k, false)).collect::<Vec<_>>());
}

/// Types for real, so it is run by hand: `cargo test -- --ignored`. A lone right Ctrl does nothing anywhere.
#[cfg(test)]
mod live {
    use super::*;

    #[test]
    #[ignore]
    fn windows_sees_a_key_go_down_and_come_up() {
        // SAFETY: only reads a key's state.
        let down = || unsafe { GetAsyncKeyState(VK_RCONTROL.into()) } < 0;
        let held = press_combo(&Output, &[Key::KEY_RIGHTCTRL]);
        std::thread::sleep(std::time::Duration::from_millis(50));
        assert!(down());
        release_combo(&Output, &held);
        std::thread::sleep(std::time::Duration::from_millis(50));
        assert!(!down());
    }
}

/// Puts the cursor where it arrives from another computer.
pub struct Pointer;

impl Pointer {
    pub fn create() -> Result<Pointer> {
        use windows_sys::Win32::UI::HiDpi::{
            SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2,
        };
        // Without this Windows would scale the coordinates. It fails only when already set.
        // SAFETY: the call takes a constant and changes how this process is told about screens.
        unsafe { SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2) };
        Ok(Pointer)
    }

    /// `x` and `y` are physical pixels.
    pub fn place(&mut self, x: f64, y: f64) -> Result<()> {
        use windows_sys::Win32::UI::WindowsAndMessaging::SetCursorPos;
        // SAFETY: the call takes two numbers.
        if unsafe { SetCursorPos(x.round() as i32, y.round() as i32) } == 0 {
            anyhow::bail!("Windows would not move the pointer: {}", std::io::Error::last_os_error());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::actions::{output, Output as Action};

    #[test]
    fn every_key_an_action_can_name_can_be_typed() {
        let letters = "a b c d e f g h i j k l m n o p q r s t u v w x y z 0 1 2 3 4 5 6 7 8 9";
        for name in letters.split(' ') {
            let Some(Action::Keys(keys)) = output(&format!("custom:{name}")) else { panic!("{name}") };
            assert_eq!(virtual_key(keys[0]).unwrap().0, u16::from(name.to_ascii_uppercase().as_bytes()[0]), "{name}");
        }
        for id in ["copy", "task_view", "show_desktop", "print_screen", "calculator", "stop", "context_menu"] {
            let Some(Action::Keys(keys)) = output(id) else { panic!("{id}") };
            assert!(keys.iter().all(|&k| virtual_key(k).is_some()), "{id}");
        }
    }
}
