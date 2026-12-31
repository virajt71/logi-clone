//! The only way to list and open devices. The HID library keeps one error string for the whole process, and
//! frees and rewrites it on each of these calls without a lock: two threads at once can free it twice, which
//! on Windows crashed the helper's tests. `clippy.toml` keeps everything else from calling them.

use hidapi::{HidApi, HidDevice, HidResult};
use std::ffi::CStr;
use std::sync::{Mutex, MutexGuard, PoisonError};

static LIBRARY: Mutex<()> = Mutex::new(());

fn alone() -> MutexGuard<'static, ()> {
    LIBRARY.lock().unwrap_or_else(PoisonError::into_inner)
}

/// The library, with the devices there are now.
#[allow(clippy::disallowed_methods)]
pub fn api() -> HidResult<HidApi> {
    let _alone = alone();
    HidApi::new()
}

#[allow(clippy::disallowed_methods)]
pub fn refresh(api: &mut HidApi) -> HidResult<()> {
    let _alone = alone();
    api.refresh_devices()
}

#[allow(clippy::disallowed_methods)]
pub fn open(api: &HidApi, path: &CStr) -> HidResult<HidDevice> {
    let _alone = alone();
    api.open_path(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc::channel;
    use std::time::Duration;

    #[test]
    fn only_one_thread_is_in_the_library_at_a_time() {
        let (done, finished) = channel();
        let held = alone();
        let other = std::thread::spawn(move || done.send(api().is_ok()));
        assert!(finished.recv_timeout(Duration::from_millis(100)).is_err(), "listed while another was in");
        drop(held);
        assert!(finished.recv_timeout(Duration::from_secs(30)).is_ok());
        other.join().unwrap().unwrap();
    }
}
