//! What a hook takes over and what it reports, the same whatever does the hooking.

use std::collections::HashSet;

#[derive(Debug, Default, Clone, PartialEq)]
// Windows has the mouse itself do the wheels, so only its keyboard hook reads these.
#[cfg_attr(windows, allow(dead_code))]
pub struct Rules {
    pub invert_wheel: bool,
    pub invert_thumb: bool,
    /// The main wheel is scaled on its way through.
    pub scroll: Option<crate::scroll::Wheel>,
    /// The thumb wheel has actions, so its scrolling is not passed on.
    pub take_thumb: bool,
    /// Buttons with their own action.
    pub taken: HashSet<u16>,
    /// The taken buttons whose movement is a gesture rather than cursor motion.
    pub gestures: HashSet<u16>,
}

impl Rules {
    pub fn needs_grab(&self) -> bool {
        self.invert_wheel || self.scroll.is_some() || self.invert_thumb || self.take_thumb || !self.taken.is_empty()
    }
}

#[cfg_attr(windows, allow(dead_code))]
pub enum HookEvent {
    Button {
        key: u16,
        down: bool,
    },
    /// Whole thumb wheel notches, positive to the right.
    Thumb(i32),
    Motion {
        dx: i32,
        dy: i32,
    },
}
