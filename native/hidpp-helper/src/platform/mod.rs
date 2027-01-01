//! Everything written for one operating system. The rest of the crate names these modules without saying which.
//! A new system gets a folder here with the same modules (see `macos/README.md`).

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
pub use linux::{hook, inject, spotlight, transport, tray};

#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub use windows::{focus, hook, inject, transport};

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
pub use macos::{hook, inject, permission, transport};
