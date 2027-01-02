//! The macOS backend. As on Windows, the mouse reports its buttons and wheels over HID++ and only the keyboard's
//! navigation keys are taken from the system (`docs/plans/macos-helper-plan.md`).

pub mod hook;
pub mod inject;
pub mod permission;
pub mod transport;
