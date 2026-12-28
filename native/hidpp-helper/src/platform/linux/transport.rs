//! The open HID node HID++ travels on. One hidraw node carries both report sizes.

pub type Device = hidapi::HidDevice;

pub fn open(api: &hidapi::HidApi, path: &std::ffi::CStr) -> hidapi::HidResult<Device> {
    api.open_path(path)
}
