//! The open HID node HID++ travels on. One hidraw node carries both report sizes.

pub type Device = hidapi::HidDevice;

pub fn open(api: &hidapi::HidApi, path: &std::ffi::CStr) -> hidapi::HidResult<Device> {
    crate::hid::open(api, path)
}

/// The handles that can be read on their own.
pub fn nodes(device: Device) -> Vec<hidapi::HidDevice> {
    vec![device]
}
