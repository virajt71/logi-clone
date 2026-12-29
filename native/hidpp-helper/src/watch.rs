//! Wakes the main loop when a device says something, so that it need not keep looking. Each node is opened a
//! second time, which gets its own copy of every report; the loop still reads them from its own handle.

use crate::hidpp::protocol::{LONG_ID, SHORT_ID};
use crate::Message;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::Arc;

/// How often a thread with nothing to read looks whether it is still wanted.
const CHECK_MS: i32 = 1000;

/// Watches one node until dropped, or until the node stops answering.
pub struct Watcher {
    stop: Arc<AtomicBool>,
    alive: Arc<AtomicBool>,
}

impl Watcher {
    /// `woken` is set while a wake is on its way, so that a burst of reports sends only one.
    pub fn start(
        api: &hidapi::HidApi,
        path: &str,
        events: &Sender<Message>,
        woken: &Arc<AtomicBool>,
    ) -> anyhow::Result<Watcher> {
        let nodes = crate::transport::open(api, &std::ffi::CString::new(path)?)?;
        let watcher = Watcher { stop: Arc::default(), alive: Arc::new(AtomicBool::new(true)) };
        for node in crate::transport::nodes(nodes) {
            let (stop, alive) = (watcher.stop.clone(), watcher.alive.clone());
            let (events, woken) = (events.clone(), woken.clone());
            std::thread::Builder::new().name("watch".into()).spawn(move || {
                let mut buf = [0u8; 64];
                while !stop.load(Ordering::Relaxed) {
                    match node.read_timeout(&mut buf, CHECK_MS) {
                        Ok(n) if n > 0 && is_hidpp(&buf[..n]) => wake(&events, &woken),
                        Ok(_) => {}
                        Err(_) => {
                            alive.store(false, Ordering::Relaxed);
                            // The loop finds out for itself that the device has gone.
                            wake(&events, &woken);
                            break;
                        }
                    }
                }
            })?;
        }
        Ok(watcher)
    }

    pub fn alive(&self) -> bool {
        self.alive.load(Ordering::Relaxed)
    }
}

impl Drop for Watcher {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

fn wake(events: &Sender<Message>, woken: &AtomicBool) {
    if !woken.swap(true, Ordering::SeqCst) {
        let _ = events.send(Message::Wake);
    }
}

/// A node also carries ordinary input, which the engine does not read and so should not wake for.
fn is_hidpp(report: &[u8]) -> bool {
    matches!(report.first(), Some(&SHORT_ID | &LONG_ID))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_hidpp_reports_wake_and_only_once_until_heard() {
        assert!(is_hidpp(&[SHORT_ID, 1]) && is_hidpp(&[LONG_ID]));
        assert!(!is_hidpp(&[0x02, 0, 0]) && !is_hidpp(&[]));
        let (events, heard) = std::sync::mpsc::channel();
        let woken = AtomicBool::new(false);
        wake(&events, &woken);
        wake(&events, &woken);
        assert_eq!(heard.try_iter().count(), 1);
    }
}
