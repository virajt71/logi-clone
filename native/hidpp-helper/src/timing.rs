//! Milliseconds since the helper started, for the startup timings in the debug log (`HIDPP_DEBUG`).

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Instant;

static STARTED: OnceLock<Instant> = OnceLock::new();

pub fn start() {
    let _ = STARTED.set(Instant::now());
}

pub fn mark(what: impl std::fmt::Display) {
    log::debug!("[timing] {}ms {what}", STARTED.get_or_init(Instant::now).elapsed().as_millis());
}

/// The first answer from any device.
pub fn first_reply() {
    static SEEN: AtomicBool = AtomicBool::new(false);
    if !SEEN.swap(true, Ordering::Relaxed) {
        mark("first HID++ reply");
    }
}
