//! The virtual input device: actions and the grabbed mouse's own events go out through it.

use anyhow::Result;
use evdev::uinput::{VirtualDevice, VirtualDeviceBuilder};
use evdev::{AbsInfo, AbsoluteAxisType, AttributeSet, EventType, InputEvent, Key, RelativeAxisType, UinputAbsSetup};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

pub const NAME: &str = "tactile virtual input";

pub type Output = Arc<Mutex<VirtualDevice>>;

pub fn create() -> Result<Output> {
    let mut keys = AttributeSet::<Key>::new();
    // Keyboard and media keys, then the mouse buttons. No touch or tablet codes, so it is not taken for one.
    for code in (1..0x100).chain(Key::BTN_LEFT.0..=Key::BTN_TASK.0) {
        keys.insert(Key(code));
    }
    let mut axes = AttributeSet::<RelativeAxisType>::new();
    for axis in [
        RelativeAxisType::REL_X,
        RelativeAxisType::REL_Y,
        RelativeAxisType::REL_WHEEL,
        RelativeAxisType::REL_HWHEEL,
        RelativeAxisType::REL_WHEEL_HI_RES,
        RelativeAxisType::REL_HWHEEL_HI_RES,
    ] {
        axes.insert(axis);
    }
    let device = VirtualDeviceBuilder::new()?.name(NAME).with_keys(&keys)?.with_relative_axes(&axes)?.build()?;
    Ok(Arc::new(Mutex::new(device)))
}

pub fn emit(output: &Output, events: &[InputEvent]) {
    let mut device = output.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    if let Err(e) = device.emit(events) {
        log::warn!("[input] could not send events: {e}");
    }
}

pub fn key(output: &Output, key: Key, down: bool) {
    emit(output, &[InputEvent::new(EventType::KEY, key.0, down as i32)]);
}

fn turn(output: &Output, fine_axis: RelativeAxisType, notch_axis: RelativeAxisType, fine: i32, notches: i32) {
    let events: Vec<_> = [(fine_axis, fine), (notch_axis, notches)]
        .into_iter()
        .filter(|&(_, value)| value != 0)
        .map(|(axis, value)| InputEvent::new(EventType::RELATIVE, axis.0, value))
        .collect();
    if !events.is_empty() {
        emit(output, &events);
    }
}

/// Scrolls the main wheel's way: fine steps in 120ths of a notch, and the whole notches among them.
pub fn scroll(output: &Output, fine: i32, notches: i32) {
    turn(output, RelativeAxisType::REL_WHEEL_HI_RES, RelativeAxisType::REL_WHEEL, fine, notches);
}

pub fn sideways(output: &Output, fine: i32, notches: i32) {
    turn(output, RelativeAxisType::REL_HWHEEL_HI_RES, RelativeAxisType::REL_HWHEEL, fine, notches);
}

/// Presses a key combination and returns the keys in release order so callers can release without blocking.
pub fn press_combo(output: &Output, keys: &[Key]) -> Vec<Key> {
    let press: Vec<_> = keys.iter().map(|k| InputEvent::new(EventType::KEY, k.0, 1)).collect();
    emit(output, &press);
    keys.iter().rev().copied().collect()
}

/// Releases keys previously pressed by `press_combo`.
pub fn release_combo(output: &Output, keys: &[Key]) {
    let release: Vec<_> = keys.iter().map(|k| InputEvent::new(EventType::KEY, k.0, 0)).collect();
    emit(output, &release);
}

/// Presses a key combination and releases it in reverse order.
#[allow(dead_code)]
pub fn tap(output: &Output, keys: &[Key]) {
    let release = press_combo(output, keys);
    thread::sleep(Duration::from_millis(30));
    release_combo(output, &release);
}

/// The range of the pointer device's axes, which the desktop stretches over all the screens together.
const SPAN: i32 = 0xFFFF;

/// An absolute pointer, for putting the cursor where the pointer arrives from another computer.
pub struct Pointer(VirtualDevice);

impl Pointer {
    pub fn create() -> Result<Pointer> {
        let mut keys = AttributeSet::<Key>::new();
        // A button makes it a pointer rather than a joystick.
        keys.insert(Key::BTN_LEFT);
        let axis = |code| UinputAbsSetup::new(code, AbsInfo::new(0, 0, SPAN, 0, 0, 0));
        let device = VirtualDeviceBuilder::new()?
            .name("tactile pointer")
            .with_keys(&keys)?
            .with_absolute_axis(&axis(AbsoluteAxisType::ABS_X))?
            .with_absolute_axis(&axis(AbsoluteAxisType::ABS_Y))?
            .build()?;
        // The desktop needs a moment to notice a new device; what it is sent before that is lost.
        thread::sleep(Duration::from_millis(400));
        Ok(Pointer(device))
    }

    /// `x` and `y` are fractions of the box around all the screens.
    pub fn place(&mut self, x: f64, y: f64) -> Result<()> {
        let value = |f: f64| (f.clamp(0.0, 1.0) * f64::from(SPAN)).round() as i32;
        let at = |axis: AbsoluteAxisType, v| InputEvent::new(EventType::ABSOLUTE, axis.0, v);
        // A position the device already reports is not passed on, so it is moved aside first.
        let (x, y) = (value(x), value(y));
        let aside = if x > 0 { x - 1 } else { 1 };
        self.0.emit(&[at(AbsoluteAxisType::ABS_X, aside), at(AbsoluteAxisType::ABS_Y, y)])?;
        self.0.emit(&[at(AbsoluteAxisType::ABS_X, x), at(AbsoluteAxisType::ABS_Y, y)])?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `WARP=0.25,0.5 cargo test -- --ignored moves_the_cursor` moves the real cursor.
    #[test]
    #[ignore]
    fn moves_the_cursor() {
        let at = std::env::var("WARP").unwrap_or_else(|_| "0.5,0.5".into());
        let (x, y) = at.split_once(',').expect("WARP=x,y");
        let mut pointer = Pointer::create().unwrap();
        pointer.place(x.parse().unwrap(), y.parse().unwrap()).unwrap();
        thread::sleep(Duration::from_millis(200));
    }
}
