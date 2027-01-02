//! The keyboard's navigation keys, which have no HID++ control, are taken with an event tap. macOS does not say
//! which keyboard a key came from there, so while one is remapped it is remapped on every keyboard. The mouse
//! needs no hook: its buttons and wheels are diverted in the mouse itself.

use crate::inject::{SIGNATURE, SOURCE_DATA};
use crate::keys::Key;
pub use crate::rules::{HookEvent, Rules};
use anyhow::{anyhow, Result};
use std::collections::HashSet;
use std::ffi::c_void;
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread::{self, JoinHandle};

type Ref = *mut c_void;
type Callback = unsafe extern "C" fn(Ref, u32, Ref, Ref) -> Ref;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn CGEventTapCreate(tap: u32, place: u32, options: u32, events: u64, callback: Callback, data: Ref) -> Ref;
    fn CGEventTapEnable(tap: Ref, enable: bool);
    fn CGEventGetIntegerValueField(event: Ref, field: u32) -> i64;
    fn CGEventSourceKeyState(state: i32, key: u16) -> bool;
    fn CGEventSourceButtonState(state: i32, button: u32) -> bool;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    static kCFRunLoopCommonModes: Ref;
    fn CFMachPortCreateRunLoopSource(allocator: Ref, port: Ref, order: isize) -> Ref;
    fn CFRunLoopGetCurrent() -> Ref;
    fn CFRunLoopAddSource(run_loop: Ref, source: Ref, mode: Ref);
    fn CFRunLoopRun();
    fn CFRunLoopStop(run_loop: Ref);
    fn CFRelease(object: Ref);
}

const KEY_DOWN: u32 = 10;
const KEY_UP: u32 = 11;
/// The system switches a tap off when it is slow to answer, and says so this way.
const TIMED_OUT: u32 = 0xFFFF_FFFE;
/// kCGKeyboardEventKeycode.
const KEYCODE: u32 = 9;

pub type NodesStamp = ();

pub fn nodes_stamp() -> Option<NodesStamp> {
    None
}

pub fn mice(_: &HashSet<u16>) -> Vec<String> {
    Vec::new()
}

/// One tap stands for every keyboard.
pub fn keyboards(products: &HashSet<u16>) -> Vec<String> {
    (!products.is_empty()).then(|| "keyboard".to_string()).into_iter().collect()
}

/// Insert is the key macOS calls Help.
fn navigation(code: i64) -> Option<Key> {
    match code {
        114 => Some(Key::KEY_INSERT),
        115 => Some(Key::KEY_HOME),
        116 => Some(Key::KEY_PAGEUP),
        119 => Some(Key::KEY_END),
        121 => Some(Key::KEY_PAGEDOWN),
        _ => None,
    }
}

struct State {
    rules: Arc<Mutex<Rules>>,
    events: Sender<crate::Message>,
    held: HashSet<u16>,
    tap: Ref,
}

impl State {
    /// Whether the key is ours, so that nothing else is to see it.
    fn take(&mut self, key: Key, down: bool) -> bool {
        // A release follows its press, even if the rules changed while the key was down.
        let held = self.held.contains(&key.0);
        let wanted = || self.rules.lock().unwrap_or_else(PoisonError::into_inner).taken.contains(&key.0);
        if !(held || down && wanted()) {
            return false;
        }
        if down != held {
            if down {
                self.held.insert(key.0);
            } else {
                self.held.remove(&key.0);
            }
            let _ = self.events.send(crate::Message::Hook(HookEvent::Button { key: key.0, down }));
        }
        true
    }
}

unsafe extern "C" fn filter(_: Ref, kind: u32, event: Ref, data: Ref) -> Ref {
    // SAFETY: `data` is the State of the thread running this loop, which is the only one to call here.
    let state = unsafe { &mut *data.cast::<State>() };
    if kind == TIMED_OUT {
        // SAFETY: the tap is the one this callback belongs to.
        unsafe { CGEventTapEnable(state.tap, true) };
    } else if kind == KEY_DOWN || kind == KEY_UP {
        // SAFETY: the event is valid for as long as this call lasts.
        let (ours, code) =
            unsafe { (CGEventGetIntegerValueField(event, SOURCE_DATA), CGEventGetIntegerValueField(event, KEYCODE)) };
        if ours != SIGNATURE && navigation(code).is_some_and(|key| state.take(key, kind == KEY_DOWN)) {
            return std::ptr::null_mut();
        }
    }
    event
}

/// A run loop, which any thread may stop.
struct RunLoop(Ref);
// SAFETY: CFRunLoopStop is safe to call from another thread.
unsafe impl Send for RunLoop {}

pub struct Hook {
    pub path: String,
    run_loop: RunLoop,
    thread: Option<JoinHandle<()>>,
}

impl Hook {
    pub fn start(
        path: String,
        rules: Arc<Mutex<Rules>>,
        _: crate::inject::Output,
        events: Sender<crate::Message>,
    ) -> Result<Hook> {
        let (ready, started) = channel();
        let thread = thread::Builder::new().name("keys".into()).spawn(move || {
            let mut state = Box::new(State { rules, events, held: HashSet::new(), tap: std::ptr::null_mut() });
            // SAFETY: `state` outlives the run loop, and the tap and source are released after it.
            unsafe {
                let data = std::ptr::addr_of_mut!(*state).cast();
                let tap = CGEventTapCreate(1, 0, 0, 1 << KEY_DOWN | 1 << KEY_UP, filter, data);
                if tap.is_null() {
                    let _ = ready.send(None);
                    return;
                }
                state.tap = tap;
                let source = CFMachPortCreateRunLoopSource(std::ptr::null_mut(), tap, 0);
                CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
                let _ = ready.send(Some(RunLoop(CFRunLoopGetCurrent())));
                CFRunLoopRun();
                CGEventTapEnable(tap, false);
                CFRelease(source);
                CFRelease(tap);
            }
            for key in state.held.drain() {
                let _ = state.events.send(crate::Message::Hook(HookEvent::Button { key, down: false }));
            }
        })?;
        let run_loop = started.recv()?.ok_or_else(|| anyhow!("macOS refused the keyboard tap"))?;
        Ok(Hook { path, run_loop, thread: Some(thread) })
    }

    pub fn is_running(&self) -> bool {
        self.thread.as_ref().is_some_and(|t| !t.is_finished())
    }
}

impl Drop for Hook {
    fn drop(&mut self) {
        if let Some(thread) = self.thread.take() {
            // A stop that comes before the loop runs is lost, so it is asked until the thread has gone.
            while !thread.is_finished() {
                // SAFETY: the run loop lives as long as its thread.
                unsafe { CFRunLoopStop(self.run_loop.0) };
                thread::sleep(std::time::Duration::from_millis(5));
            }
            let _ = thread.join();
        }
    }
}

/// Whether any key is down, on whichever keyboard.
pub fn keys_held(_: &HashSet<u16>) -> bool {
    // A test must not depend on what is pressed while it runs.
    // SAFETY: the call only reads the state of a key. 0 is the session's combined state.
    !cfg!(test) && (0..128).any(|key| unsafe { CGEventSourceKeyState(0, key) })
}

/// Whether a mouse button is down, on whichever mouse.
pub fn button_held(_: &HashSet<u16>) -> bool {
    // SAFETY: the call only reads the state of a button.
    !cfg!(test) && (0..3).any(|button| unsafe { CGEventSourceButtonState(0, button) })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_taken_key_is_reported_once_and_its_release_follows() {
        let (events, seen) = channel();
        let rules = Arc::new(Mutex::new(Rules { taken: [Key::KEY_HOME.0].into(), ..Rules::default() }));
        let mut state = State { rules: rules.clone(), events, held: HashSet::new(), tap: std::ptr::null_mut() };
        assert_eq!(navigation(115), Some(Key::KEY_HOME));
        assert!(!state.take(Key::KEY_END, true));
        assert!(state.take(Key::KEY_HOME, true));
        assert!(state.take(Key::KEY_HOME, true), "a repeat is swallowed too");
        rules.lock().unwrap().taken.clear();
        assert!(state.take(Key::KEY_HOME, false));
        assert_eq!(seen.try_iter().count(), 2);
    }
}
