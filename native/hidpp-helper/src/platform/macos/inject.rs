//! Keys, clicks and scrolling go out as CoreGraphics events, which need Accessibility. Pointer placement is not
//! written yet.

use crate::keys::Key;
use anyhow::{bail, Result};
use std::ffi::{c_char, c_void};
use std::sync::{Arc, Mutex};

#[repr(C)]
#[derive(Clone, Copy)]
struct Point {
    x: f64,
    y: f64,
}

type Ref = *mut c_void;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn CGEventCreateScrollWheelEvent2(source: Ref, unit: u32, wheels: u32, w1: i32, w2: i32, w3: i32) -> Ref;
    fn CGEventSetIntegerValueField(event: Ref, field: u32, value: i64);
    fn CGEventCreate(source: Ref) -> Ref;
    fn CGEventGetLocation(event: Ref) -> Point;
    fn CGEventCreateKeyboardEvent(source: Ref, code: u16, down: bool) -> Ref;
    fn CGEventCreateMouseEvent(source: Ref, kind: u32, at: Point, button: u32) -> Ref;
    fn CGEventSetFlags(event: Ref, flags: u64);
    fn CGEventPost(tap: u32, event: Ref);
    fn CFRelease(object: Ref);
}

#[link(name = "AppKit", kind = "framework")]
extern "C" {}

#[link(name = "objc")]
extern "C" {
    fn objc_getClass(name: *const c_char) -> Ref;
    fn sel_registerName(name: *const c_char) -> Ref;
    fn objc_msgSend();
    fn objc_autoreleasePoolPush() -> Ref;
    fn objc_autoreleasePoolPop(pool: Ref);
}

/// Marks events as ours, so that the keyboard tap leaves them alone.
pub const SIGNATURE: i64 = 0x4C4F_4749;
/// kCGEventSourceUserData.
pub const SOURCE_DATA: u32 = 42;

#[derive(Clone)]
pub struct Output {
    /// "Natural" scrolling turns real wheels round, but not events made here.
    natural: bool,
    /// What was left of a pixel, up and down, then sideways.
    left_over: Arc<Mutex<(i32, i32)>>,
}

fn natural_scrolling() -> bool {
    // On unless switched off.
    std::process::Command::new("/usr/bin/defaults")
        .args(["read", "-g", "com.apple.swipescrolldirection"])
        .output()
        .map_or(true, |out| out.stdout.first() != Some(&b'0'))
}

pub fn create() -> Result<Output> {
    // Without it macOS drops what is sent and says nothing.
    if !crate::platform::permission::may_send() {
        bail!("Accessibility is not allowed");
    }
    Ok(Output { natural: natural_scrolling(), left_over: Arc::default() })
}

/// The virtual key of a code, on a US layout.
fn virtual_key(key: Key) -> Option<u16> {
    // Letters in the order of the three rows they are numbered by.
    const ROWS: [(u16, &[u16]); 3] = [
        (16, &[12, 13, 14, 15, 17, 16, 32, 34, 31, 35]),
        (30, &[0, 1, 2, 3, 5, 4, 38, 40, 37]),
        (44, &[6, 7, 8, 9, 11, 45, 46]),
    ];
    const DIGITS: [u16; 10] = [18, 19, 20, 21, 23, 22, 26, 28, 25, 29];
    const FUNCTION: [u16; 10] = [122, 120, 99, 118, 96, 97, 98, 100, 101, 109];
    for (first, row) in ROWS {
        if let Some(&code) = key.0.checked_sub(first).and_then(|i| row.get(usize::from(i))) {
            return Some(code);
        }
    }
    match key.0 {
        2..=11 => Some(DIGITS[usize::from(key.0 - 2)]),
        59..=68 => Some(FUNCTION[usize::from(key.0 - 59)]),
        87 => Some(103),
        88 => Some(111),
        _ => Some(match key {
            Key::KEY_ESC => 53,
            Key::KEY_MINUS => 27,
            Key::KEY_EQUAL => 24,
            Key::KEY_BACKSPACE => 51,
            Key::KEY_TAB => 48,
            Key::KEY_LEFTBRACE => 33,
            Key::KEY_RIGHTBRACE => 30,
            Key::KEY_ENTER => 36,
            Key::KEY_LEFTCTRL => 59,
            Key::KEY_SEMICOLON => 41,
            Key::KEY_APOSTROPHE => 39,
            Key::KEY_GRAVE => 50,
            Key::KEY_LEFTSHIFT => 56,
            Key::KEY_BACKSLASH => 42,
            Key::KEY_COMMA => 43,
            Key::KEY_DOT => 47,
            Key::KEY_SLASH => 44,
            Key::KEY_LEFTALT => 58,
            Key::KEY_SPACE => 49,
            Key::KEY_RIGHTCTRL => 62,
            Key::KEY_HOME => 115,
            Key::KEY_UP => 126,
            Key::KEY_PAGEUP => 116,
            Key::KEY_LEFT => 123,
            Key::KEY_RIGHT => 124,
            Key::KEY_END => 119,
            Key::KEY_DOWN => 125,
            Key::KEY_PAGEDOWN => 121,
            Key::KEY_DELETE => 117,
            Key::KEY_LEFTMETA => 55,
            Key::KEY_FN => 63,
            _ => return None,
        }),
    }
}

/// The number of a key that macOS takes as a system event rather than a key.
fn media_key(key: Key) -> Option<u32> {
    Some(match key {
        Key::KEY_VOLUMEUP => 0,
        Key::KEY_VOLUMEDOWN => 1,
        Key::KEY_BRIGHTNESSUP => 2,
        Key::KEY_BRIGHTNESSDOWN => 3,
        Key::KEY_MUTE => 7,
        Key::KEY_PLAYPAUSE => 16,
        Key::KEY_NEXTSONG => 17,
        Key::KEY_PREVIOUSSONG => 18,
        _ => return None,
    })
}

/// The flag a modifier holds down for the keys pressed with it.
fn modifier(key: Key) -> u64 {
    match key {
        Key::KEY_LEFTSHIFT => 0x2_0000,
        Key::KEY_LEFTCTRL | Key::KEY_RIGHTCTRL => 0x4_0000,
        Key::KEY_LEFTALT => 0x8_0000,
        Key::KEY_LEFTMETA => 0x10_0000,
        Key::KEY_FN => 0x80_0000,
        _ => 0,
    }
}

/// What a real keyboard also says of its arrow and function keys; the system's shortcuts look for it.
fn own_flags(key: Key) -> u64 {
    const FUNCTION: u64 = 0x80_0000;
    const NUMERIC: u64 = 0x20_0000;
    match key {
        Key::KEY_UP | Key::KEY_DOWN | Key::KEY_LEFT | Key::KEY_RIGHT => FUNCTION | NUMERIC,
        _ if matches!(key.0, 59..=68 | 87 | 88) => FUNCTION,
        _ => 0,
    }
}

/// # Safety
/// `event` is one just made, or null.
unsafe fn post(event: Ref) {
    if !event.is_null() {
        CGEventSetIntegerValueField(event, SOURCE_DATA, SIGNATURE);
        CGEventPost(0, event);
        CFRelease(event);
    }
}

fn keyboard(code: u16, down: bool, flags: u64) {
    // SAFETY: the event is released by `post`.
    unsafe {
        let event = CGEventCreateKeyboardEvent(std::ptr::null_mut(), code, down);
        if !event.is_null() {
            CGEventSetFlags(event, flags);
        }
        post(event);
    }
}

/// The kinds of the down and up events, and the button's number.
fn button(key: Key) -> Option<(u32, u32, u32)> {
    Some(match key {
        Key::BTN_LEFT => (1, 2, 0),
        Key::BTN_RIGHT => (3, 4, 1),
        Key::BTN_MIDDLE => (25, 26, 2),
        Key::BTN_SIDE => (25, 26, 3),
        Key::BTN_EXTRA => (25, 26, 4),
        _ => return None,
    })
}

fn click(down_kind: u32, up_kind: u32, number: u32, down: bool) {
    // SAFETY: both events are released, the first here and the second by `post`.
    unsafe {
        let here = CGEventCreate(std::ptr::null_mut());
        if here.is_null() {
            return;
        }
        let at = CGEventGetLocation(here);
        CFRelease(here);
        let kind = if down { down_kind } else { up_kind };
        post(CGEventCreateMouseEvent(std::ptr::null_mut(), kind, at, number));
    }
}

fn media(number: u32, down: bool) {
    type Make = unsafe extern "C" fn(Ref, Ref, usize, Point, usize, f64, isize, Ref, i16, isize, isize) -> Ref;
    type Get = unsafe extern "C" fn(Ref, Ref) -> Ref;
    let state: usize = if down { 0xA } else { 0xB };
    // SAFETY: each call matches its method's signature; the pool owns the NSEvent and its CGEvent.
    unsafe {
        let pool = objc_autoreleasePoolPush();
        let make: Make = std::mem::transmute(objc_msgSend as unsafe extern "C" fn());
        let get: Get = std::mem::transmute(objc_msgSend as unsafe extern "C" fn());
        let selector = sel_registerName(
            c"otherEventWithType:location:modifierFlags:timestamp:windowNumber:context:subtype:data1:data2:".as_ptr(),
        );
        let data = ((number as usize) << 16 | state << 8) as isize;
        let event = make(
            objc_getClass(c"NSEvent".as_ptr()),
            selector,
            14,
            Point { x: 0.0, y: 0.0 },
            state << 8,
            0.0,
            0,
            std::ptr::null_mut(),
            8,
            data,
            -1,
        );
        if !event.is_null() {
            let native = get(event, sel_registerName(c"CGEvent".as_ptr()));
            if !native.is_null() {
                CGEventSetIntegerValueField(native, SOURCE_DATA, SIGNATURE);
                CGEventPost(0, native);
            }
        }
        objc_autoreleasePoolPop(pool);
    }
}

fn send(code: Key, down: bool, held: u64) {
    if let Some(number) = media_key(code) {
        media(number, down);
    } else if let Some((down_kind, up_kind, number)) = button(code) {
        click(down_kind, up_kind, number, down);
    } else if let Some(virtual_code) = virtual_key(code) {
        keyboard(virtual_code, down, held | own_flags(code));
    } else if code == Key::KEY_CALC && down {
        if let Err(e) = std::process::Command::new("/usr/bin/open").args(["-a", "Calculator"]).spawn() {
            log::warn!("[input] could not open the calculator: {e}");
        }
    }
}

/// What a test run would have sent, in place of sending it.
#[cfg(test)]
pub mod recorded {
    use crate::keys::Key;
    use std::cell::RefCell;

    #[derive(Debug, Clone, PartialEq)]
    pub enum Sent {
        Key(Key, bool),
        Combo(Vec<Key>),
        Scroll(i32),
        Sideways(i32),
        Run(Vec<String>),
    }

    thread_local!(static SENT: RefCell<Vec<Sent>> = const { RefCell::new(Vec::new()) });

    pub fn note(sent: Sent) {
        SENT.with_borrow_mut(|all| all.push(sent));
    }

    pub fn take() -> Vec<Sent> {
        SENT.take()
    }
}

pub fn key(_: &Output, code: Key, down: bool) {
    #[cfg(test)]
    return recorded::note(recorded::Sent::Key(code, down));
    #[cfg(not(test))]
    send(code, down, if down { modifier(code) } else { 0 });
}

/// How far a notch goes.
const PIXELS: i32 = 40;

/// Whole pixels in `fine` 120ths of a notch, keeping the rest for next time.
fn pixels(fine: i32, left_over: &mut i32) -> i32 {
    let all = fine * PIXELS + *left_over;
    let whole = all / crate::scroll::NOTCH;
    *left_over = all - whole * crate::scroll::NOTCH;
    whole
}

fn turn(vertical: i32, horizontal: i32) {
    if vertical != 0 || horizontal != 0 {
        // SAFETY: the event is released by `post`. Unit 0 is pixels.
        unsafe { post(CGEventCreateScrollWheelEvent2(std::ptr::null_mut(), 0, 2, vertical, horizontal, 0)) };
    }
}

pub fn scroll(out: &Output, fine: i32, _notches: i32) {
    #[cfg(test)]
    recorded::note(recorded::Sent::Scroll(fine));
    if cfg!(test) {
        return;
    }
    let amount = pixels(fine, &mut out.left_over.lock().unwrap_or_else(std::sync::PoisonError::into_inner).0);
    turn(if out.natural { -amount } else { amount }, 0);
}

pub fn sideways(out: &Output, fine: i32, _notches: i32) {
    #[cfg(test)]
    recorded::note(recorded::Sent::Sideways(fine));
    if cfg!(test) {
        return;
    }
    let amount = pixels(fine, &mut out.left_over.lock().unwrap_or_else(std::sync::PoisonError::into_inner).1);
    // Positive is to the right here, and to the left for CoreGraphics.
    turn(0, if out.natural { amount } else { -amount });
}

/// Presses a key combination and returns the keys in release order so callers can release without blocking.
pub fn press_combo(_: &Output, keys: &[Key]) -> Vec<Key> {
    #[cfg(test)]
    recorded::note(recorded::Sent::Combo(keys.to_vec()));
    if cfg!(test) {
        return Vec::new();
    }
    let mut held = 0;
    for &code in keys {
        held |= modifier(code);
        send(code, true, held);
    }
    keys.iter().rev().copied().collect()
}

/// Releases keys previously pressed by `press_combo`.
pub fn release_combo(_: &Output, keys: &[Key]) {
    if cfg!(test) {
        return;
    }
    let mut held = keys.iter().fold(0, |all, &code| all | modifier(code));
    for &code in keys {
        held &= !modifier(code);
        send(code, false, held);
    }
}

pub struct Pointer;

impl Pointer {
    pub fn create() -> Result<Pointer> {
        bail!("the pointer cannot be placed on macOS yet")
    }

    pub fn place(&mut self, _: f64, _: f64) -> Result<()> {
        bail!("the pointer cannot be placed on macOS yet")
    }
}

/// Nothing here sends anything: the tables are what can be checked.
#[cfg(test)]
mod tests {
    use super::*;
    use crate::actions::{output, Output as Action};

    #[test]
    fn every_key_the_ring_or_a_shortcut_names_can_be_sent() {
        let letters = "a b c d e f g h i j k l m n o p q r s t u v w x y z 0 1 2 3 4 5 6 7 8 9 f1 f11 f12";
        let named = letters.split(' ').map(|k| format!("custom:super+{k}"));
        let ring = "play_pause next_track prev_track volume_mute volume_up volume_down desktop_left desktop_right \
                    task_view show_desktop screenshot_area print_screen emoji calculator lock copy cut paste undo redo \
                    new_tab tab_prev tab_next switch_application snap_left snap_right maximize_window minimize_window \
                    close_window zoom_in zoom_out zoom_reset rotate_left rotate_right pan_left pan_right pan_up \
                    pan_down brightness_up brightness_down right_ctrl home end page_up page_down input_language \
                    mouse_back_click mouse_forward_click";
        for id in named.chain(ring.split_whitespace().map(str::to_string)) {
            let Some(Action::Keys(keys)) = output(&id) else { panic!("{id}") };
            let sent = |k: Key| virtual_key(k).is_some() || media_key(k).is_some() || k == Key::KEY_CALC;
            assert!(keys.iter().all(|&k| sent(k)), "{id}");
        }
    }

    #[test]
    fn small_turns_add_up_to_whole_pixels() {
        let mut left = 0;
        let moved: i32 = (0..15).map(|_| pixels(8, &mut left)).sum();
        assert_eq!((moved, left), (PIXELS, 0));
        assert_eq!(pixels(-120, &mut left), -PIXELS);
    }

    #[test]
    fn letters_are_where_a_us_keyboard_has_them() {
        let codes = [Key::KEY_A, Key::KEY_C, Key::KEY_V, Key::KEY_Q, Key::KEY_4].map(virtual_key);
        assert_eq!(codes, [Some(0), Some(8), Some(9), Some(12), Some(21)]);
    }
}

#[cfg(test)]
mod real_input;
