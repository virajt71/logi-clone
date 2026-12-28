//! The open HID node HID++ travels on. On Linux one hidraw node carries both report sizes. Windows
//! gives each top-level collection a path of its own: short (0x10) reports on one, long (0x11) on another.

#[cfg(target_os = "linux")]
pub type Device = hidapi::HidDevice;

#[cfg(target_os = "linux")]
pub fn open(api: &hidapi::HidApi, path: &std::ffi::CStr) -> hidapi::HidResult<Device> {
    api.open_path(path)
}

#[cfg(windows)]
pub use self::split::{collection_group, open, Device};

#[cfg(windows)]
mod split {
    use crate::hidpp::protocol::{LONG_ID, LONG_LEN, SHORT_ID};
    use hidapi::{HidApi, HidDevice, HidResult};
    use std::ffi::CStr;
    use std::time::{Duration, Instant};

    pub struct Device {
        /// The collection for long reports, which is the path a device is known by.
        long: HidDevice,
        /// Receivers answer and send notices in short reports too. Bluetooth devices have none.
        short: Option<HidDevice>,
    }

    /// What the collections of one interface share: the path without its collection number and the
    /// collection's own instance number.
    pub fn collection_group(path: &str) -> String {
        let path = path.to_ascii_lowercase();
        let mut parts: Vec<String> = path.split('#').map(str::to_string).collect();
        if parts.len() < 3 {
            return path;
        }
        if let Some(at) = parts[1].find("&col") {
            parts[1].truncate(at);
            if let Some(end) = parts[2].rfind('&') {
                parts[2].truncate(end);
            }
        }
        parts[..3].join("#")
    }

    pub fn open(api: &HidApi, path: &CStr) -> HidResult<Device> {
        let long = api.open_path(path)?;
        let group = collection_group(&path.to_string_lossy());
        let short = api
            .device_list()
            .find(|d| {
                d.usage_page() == 0xFF00
                    && d.usage() == 0x0001
                    && collection_group(&d.path().to_string_lossy()) == group
            })
            .and_then(|d| api.open_path(d.path()).ok());
        Ok(Device { long, short })
    }

    impl Device {
        pub fn write(&self, message: &[u8]) -> HidResult<usize> {
            match (&self.short, message.first()) {
                (Some(short), Some(&SHORT_ID)) => short.write(message),
                (None, Some(&SHORT_ID)) => {
                    let mut long = [0u8; LONG_LEN];
                    long[..message.len()].copy_from_slice(message);
                    long[0] = LONG_ID;
                    self.long.write(&long)
                }
                _ => self.long.write(message),
            }
        }

        /// The next report from either collection; 0 when none came in time.
        pub fn read_timeout(&self, buf: &mut [u8], timeout_ms: i32) -> HidResult<usize> {
            let Some(short) = &self.short else { return self.long.read_timeout(buf, timeout_ms) };
            let deadline = Instant::now() + Duration::from_millis(timeout_ms.max(0) as u64);
            loop {
                let n = short.read_timeout(buf, 0)?;
                if n > 0 {
                    return Ok(n);
                }
                let left = deadline.saturating_duration_since(Instant::now()).as_millis().min(5) as i32;
                let n = self.long.read_timeout(buf, left)?;
                if n > 0 || Instant::now() >= deadline {
                    return Ok(n);
                }
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::collection_group;

        #[test]
        fn the_collections_of_one_interface_go_together() {
            let short = r"\\?\HID#VID_046D&PID_C548&MI_02&Col01#8&1a2b&0&0000#{guid}";
            let long = r"\\?\HID#VID_046D&PID_C548&MI_02&Col02#8&1a2b&0&0001#{guid}";
            let other = r"\\?\HID#VID_046D&PID_C548&MI_02&Col02#8&9999&0&0001#{guid}";
            assert_eq!(collection_group(short), collection_group(long));
            assert_ne!(collection_group(long), collection_group(other));
        }
    }
}
