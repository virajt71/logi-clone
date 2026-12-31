//! What Electron asks for. An absent field means "leave the device as it is".

use serde::Deserialize;
use std::collections::HashMap;

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Config {
    pub mouse: Mouse,
    pub keyboard: Keyboard,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Mouse {
    pub dpi: Option<u16>,
    pub smart_shift: Option<SmartShift>,
    pub invert_scroll: bool,
    pub invert_thumb: bool,
    /// Keyed by "middle", "shift", "forward", "back", "gesture".
    pub buttons: HashMap<String, Binding>,
    pub thumbwheel: Option<Thumbwheel>,
    /// The main wheel's speed, where it is not the mouse's own.
    pub scroll: Option<crate::scroll::Wheel>,
    /// The thumb wheel's, from 0 to 100. Set, the wheel is taken over, which reads it far more finely.
    pub thumb_speed: Option<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
pub struct SmartShift {
    pub mode: u8,
    pub threshold: u8,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(untagged)]
pub enum Binding {
    Action { action: String },
    Gestures { gestures: Gestures },
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Gestures {
    pub left: String,
    pub right: String,
    pub up: String,
    pub down: String,
    pub click: String,
}

/// Actions for the thumb wheel turned right (positive) and left (negative).
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Thumbwheel {
    pub right: String,
    pub left: String,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Keyboard {
    /// Remapped keys by the app's ids ("f1", "insert"), each with its action.
    pub keys: HashMap<String, String>,
    /// Keys to switch off in the keyboard itself ("caps-lock", "insert"). Absent leaves them as they are.
    pub disabled: Option<Vec<String>>,
}
