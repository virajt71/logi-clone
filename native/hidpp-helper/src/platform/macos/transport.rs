//! The open HID device HID++ travels on. macOS gives all of a device's collections one path. A Bluetooth
//! device has no short report, so a short request goes to it as a long one.

use crate::hidpp::protocol::{LONG_ID, LONG_LEN, SHORT_ID};
use hidapi::{HidApi, HidDevice, HidResult};
use std::borrow::Cow;
use std::ffi::CStr;

pub struct Device {
    inner: HidDevice,
    takes_short: bool,
}

fn takes_short(usages: impl IntoIterator<Item = (u16, u16)>) -> bool {
    usages.into_iter().any(|usage| usage == (0xFF00, 0x0001))
}

fn fitted(message: &[u8], takes_short: bool) -> Cow<'_, [u8]> {
    if takes_short || message.first() != Some(&SHORT_ID) {
        return Cow::Borrowed(message);
    }
    let mut long = message.to_vec();
    long.resize(LONG_LEN, 0);
    long[0] = LONG_ID;
    Cow::Owned(long)
}

pub fn open(api: &HidApi, path: &CStr) -> HidResult<Device> {
    let usages = api.device_list().filter(|d| d.path() == path).map(|d| (d.usage_page(), d.usage()));
    let takes_short = takes_short(usages);
    Ok(Device { inner: crate::hid::open(api, path)?, takes_short })
}

/// The handles that can be read on their own.
pub fn nodes(device: Device) -> Vec<HidDevice> {
    vec![device.inner]
}

impl Device {
    pub fn write(&self, message: &[u8]) -> HidResult<usize> {
        self.inner.write(&fitted(message, self.takes_short))
    }

    pub fn read_timeout(&self, buf: &mut [u8], timeout_ms: i32) -> HidResult<usize> {
        self.inner.read_timeout(buf, timeout_ms)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_short_request_is_lengthened_where_there_is_no_short_report() {
        let short = [SHORT_ID, 1, 2, 3, 4, 5, 6];
        assert_eq!(&fitted(&short, true)[..], &short[..]);
        let long = fitted(&short, false);
        assert_eq!((long.len(), long[0], &long[1..7], long[7]), (LONG_LEN, LONG_ID, &short[1..], 0));
    }

    #[test]
    fn short_reports_are_taken_only_where_the_collection_is_listed() {
        assert!(takes_short([(0x0001, 0x0006), (0xFF00, 0x0001), (0xFF00, 0x0002)]));
        assert!(!takes_short([(0xFF43, 0x0202)]));
    }
}
