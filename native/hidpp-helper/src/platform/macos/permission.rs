//! Input Monitoring, which macOS asks for before a keyboard or mouse may be opened, and Accessibility, before
//! anything may be sent.

#[link(name = "IOKit", kind = "framework")]
extern "C" {
    fn IOHIDCheckAccess(request: u32) -> u32;
    fn IOHIDRequestAccess(request: u32) -> bool;
}

const LISTEN: u32 = 1;
const GRANTED: u32 = 0;

/// Shows the system's question the first time; afterwards it only answers.
pub fn request() -> bool {
    // SAFETY: takes a constant and returns a value.
    unsafe { IOHIDRequestAccess(LISTEN) }
}

pub fn granted() -> bool {
    // A test run has no way to be allowed, and is not about this.
    // SAFETY: takes a constant and returns a value.
    cfg!(test) || unsafe { IOHIDCheckAccess(LISTEN) } == GRANTED
}

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
}

/// Whether keys, clicks and scrolling may be sent. Asked each time: it can be allowed while the app runs.
pub fn may_send() -> bool {
    // A test run sends nothing, whatever it is allowed.
    // SAFETY: takes nothing and returns a value.
    cfg!(test) || unsafe { AXIsProcessTrusted() }
}
