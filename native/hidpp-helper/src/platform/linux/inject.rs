//! The virtual input device: actions and the grabbed mouse's own events go out through it.

use anyhow::Result;
use evdev::uinput::{VirtualDevice, VirtualDeviceBuilder};
use evdev::{AttributeSet, EventType, InputEvent, Key, RelativeAxisType};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

pub const NAME: &str = "logi-clone virtual input";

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
