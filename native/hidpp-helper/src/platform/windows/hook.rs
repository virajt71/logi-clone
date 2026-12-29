//! The keyboard's navigation keys, which have no HID++ control, are taken with a low-level keyboard hook.
//! Windows does not say which keyboard a key came from there, so while one is remapped it is remapped on
//! every keyboard. The mouse needs no hook: its buttons and wheels are diverted in the mouse itself.

use crate::keys::Key;
pub use crate::rules::{HookEvent, Rules};
use anyhow::{anyhow, Result};
use std::cell::RefCell;
use std::collections::HashSet;
use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::*;
use windows_sys::Win32::UI::WindowsAndMessaging::*;

/// Nothing to compare here: listing is cheap, so it is done every time.
pub type NodesStamp = ();

pub fn nodes_stamp() -> Option<NodesStamp> {
    None
}

pub fn mice(_: &HashSet<u16>) -> Vec<String> {
    Vec::new()
}

/// One hook stands for every keyboard.
pub fn keyboards(products: &HashSet<u16>) -> Vec<String> {
    (!products.is_empty()).then(|| "keyboard".to_string()).into_iter().collect()
}

/// The dedicated navigation keys are "extended"; the same ones on the number pad are not, and are left alone.
fn navigation(vk: u16, extended: bool) -> Option<Key> {
    if !extended {
        return None;
    }
    match vk {
        VK_INSERT => Some(Key::KEY_INSERT),
        VK_HOME => Some(Key::KEY_HOME),
        VK_PRIOR => Some(Key::KEY_PAGEUP),
        VK_END => Some(Key::KEY_END),
        VK_NEXT => Some(Key::KEY_PAGEDOWN),
        _ => None,
    }
}

struct State {
    rules: Arc<Mutex<Rules>>,
    events: Sender<crate::Message>,
    held: HashSet<u16>,
}

impl State {
    /// Whether the key is ours, so that nothing else is to see it.
    fn take(&mut self, key: Key, down: bool) -> bool {
        // A release follows its press, even if the rules changed while the key was down.
        let held = self.held.contains(&key.0);
        let wanted = || self.rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner).taken.contains(&key.0);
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

thread_local! {
    static STATE: RefCell<Option<State>> = const { RefCell::new(None) };
}

unsafe extern "system" fn filter(code: i32, message: WPARAM, data: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        // SAFETY: for this hook `data` points to the event while the call lasts.
        let event = unsafe { &*(data as *const KBDLLHOOKSTRUCT) };
        if event.flags & LLKHF_INJECTED == 0 {
            if let Some(key) = navigation(event.vkCode as u16, event.flags & LLKHF_EXTENDED != 0) {
                let down = matches!(message as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
                if STATE.with_borrow_mut(|s| s.as_mut().is_some_and(|s| s.take(key, down))) {
                    return 1;
                }
            }
        }
    }
    // SAFETY: passing on what was received.
    unsafe { CallNextHookEx(std::ptr::null_mut(), code, message, data) }
}

pub struct Hook {
    pub path: String,
    id: u32,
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
        // The hook is called on the thread that set it, which has to keep reading its messages.
        let thread = thread::Builder::new().name("keys".into()).spawn(move || {
            STATE.set(Some(State { rules, events, held: HashSet::new() }));
            // SAFETY: the callback is a plain function and the hook is removed before the thread ends.
            unsafe {
                let mut message: MSG = std::mem::zeroed();
                // Makes the queue exist before anyone posts to it.
                PeekMessageW(&mut message, std::ptr::null_mut(), WM_USER, WM_USER, PM_NOREMOVE);
                let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(filter), GetModuleHandleW(std::ptr::null()), 0);
                let _ = ready.send((!hook.is_null()).then(|| GetCurrentThreadId()));
                if hook.is_null() {
                    return;
                }
                while GetMessageW(&mut message, std::ptr::null_mut(), 0, 0) > 0 {}
                UnhookWindowsHookEx(hook);
            }
            if let Some(state) = STATE.take() {
                for key in state.held {
                    let _ = state.events.send(crate::Message::Hook(HookEvent::Button { key, down: false }));
                }
            }
        })?;
        let id = started.recv()?.ok_or_else(|| anyhow!("Windows refused the keyboard hook"))?;
        Ok(Hook { path, id, thread: Some(thread) })
    }

    pub fn is_running(&self) -> bool {
        self.thread.as_ref().is_some_and(|t| !t.is_finished())
    }
}

impl Drop for Hook {
    fn drop(&mut self) {
        if let Some(thread) = self.thread.take() {
            // SAFETY: posting to our own thread's queue.
            if unsafe { PostThreadMessageW(self.id, WM_QUIT, 0, 0) } != 0 {
                let _ = thread.join();
            }
        }
    }
}

/// Whether any key is down. Windows does not say on which keyboard, so any of them counts.
pub fn keys_held(_: &HashSet<u16>) -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    // The codes below 8 are the mouse buttons.
    // SAFETY: the call only reads the state of a key.
    (0x08..=0xFE).any(|key| unsafe { GetAsyncKeyState(key) } < 0)
}

/// Whether a mouse button is down. Windows does not say which mouse, so any of them counts.
pub fn button_held(_: &HashSet<u16>) -> bool {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_MBUTTON, VK_RBUTTON};
    // SAFETY: the call only reads the state of a key.
    [VK_LBUTTON, VK_RBUTTON, VK_MBUTTON].iter().any(|&key| unsafe { GetAsyncKeyState(i32::from(key)) } < 0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_dedicated_keys_are_told_apart() {
        assert_eq!(navigation(VK_HOME, true), Some(Key::KEY_HOME));
        assert_eq!(navigation(VK_HOME, false), None);
        assert_eq!(navigation(VK_LEFT, true), None);
    }

    #[test]
    fn a_taken_key_is_reported_once_and_its_release_follows() {
        let (events, seen) = channel();
        let rules = Arc::new(Mutex::new(Rules { taken: [Key::KEY_HOME.0].into(), ..Rules::default() }));
        let mut state = State { rules: rules.clone(), events, held: HashSet::new() };
        assert!(!state.take(Key::KEY_END, true));
        assert!(state.take(Key::KEY_HOME, true));
        assert!(state.take(Key::KEY_HOME, true), "a repeat is swallowed too");
        rules.lock().unwrap().taken.clear();
        assert!(state.take(Key::KEY_HOME, false));
        assert_eq!(seen.try_iter().count(), 2);
        assert!(!state.take(Key::KEY_HOME, true));
    }
}
