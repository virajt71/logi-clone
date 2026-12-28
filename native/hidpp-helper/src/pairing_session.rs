//! The one pairing that may be under way, on a thread of its own so the devices keep working meanwhile.

use crate::hidpp::pairing::{self, Limits, Progress};
use crate::Message;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::Arc;
use std::thread::JoinHandle;

pub struct Pairing {
    events: Sender<Message>,
    running: Option<(Arc<AtomicBool>, JoinHandle<()>)>,
}

impl Pairing {
    pub fn new(events: Sender<Message>) -> Self {
        Pairing { events, running: None }
    }

    /// Ends any pairing under way and waits until it has closed the receiver again.
    pub fn cancel(&mut self) {
        if let Some((stop, thread)) = self.running.take() {
            stop.store(true, Ordering::Relaxed);
            let _ = thread.join();
        }
    }

    pub fn start(&mut self, id: &str) {
        self.cancel();
        let failed = |error: &str| Message::Paired(Progress::Failed { error: error.into() });
        let Some(receiver) = pairing::receivers().into_iter().find(|r| r.id == id) else {
            let _ = self.events.send(failed("That receiver is no longer plugged in"));
            return;
        };
        let opened = std::ffi::CString::new(receiver.id.clone())
            .ok()
            .and_then(|path| crate::transport::open(&hidapi::HidApi::new().ok()?, &path).ok());
        let Some(device) = opened else {
            let _ = self.events.send(failed("The receiver cannot be opened. Check its permissions"));
            return;
        };
        let stop = Arc::new(AtomicBool::new(false));
        let (flag, events) = (stop.clone(), self.events.clone());
        let thread = std::thread::spawn(move || {
            pairing::pair(&device, receiver.kind, &flag, Limits::default(), &mut |progress| {
                // A cancel that the app asked for needs no announcing to it.
                // The passkey is for the screen alone.
                match &progress {
                    Progress::Passkey { .. } => log::info!("[pairing] {:?}: waiting for the passkey", receiver.kind),
                    other => log::info!("[pairing] {:?}: {other:?}", receiver.kind),
                }
                if progress != Progress::Cancelled {
                    let _ = events.send(Message::Paired(progress));
                }
            });
        });
        self.running = Some((stop, thread));
    }
}

impl Drop for Pairing {
    fn drop(&mut self) {
        self.cancel();
    }
}
