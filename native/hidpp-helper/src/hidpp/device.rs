use super::protocol::*;
use super::HidppClient;
use anyhow::Result;
use hidapi::{DeviceInfo, HidApi};
use std::ffi::CStr;

const RECEIVERS: [u16; 2] = [0xC548, 0xC52B];

/// The hidraw nodes that can carry HID++: Logitech vendor pages and receivers.
pub fn hidpp_nodes(api: &HidApi) -> Vec<DeviceInfo> {
    let mut nodes: Vec<DeviceInfo> = api
        .device_list()
        .filter(|d| d.vendor_id() == LOGI_VID && (d.usage_page() >= 0xFF00 || RECEIVERS.contains(&d.product_id())))
        .cloned()
        .collect();
    // hidapi lists a node once per usage.
    nodes.sort_by(|a, b| a.path().cmp(b.path()));
    nodes.dedup_by(|a, b| a.path() == b.path());
    nodes
}

/// The USB interface a node hangs off. A Unifying receiver and the node it adds for a paired device share
/// one, so these lead to the same hardware and are not to be probed at once.
pub fn interface_of(info: &DeviceInfo) -> String {
    let path = info.path().to_string_lossy();
    let node = path.rsplit('/').next().unwrap_or_default();
    match std::fs::canonicalize(format!("/sys/class/hidraw/{node}/device")) {
        Ok(real) => {
            real.iter().map(|p| p.to_string_lossy()).take_while(|p| !is_hid_name(p)).collect::<Vec<_>>().join("/")
        }
        Err(_) => path.into_owned(),
    }
}

/// HID devices are named bus:vendor:product.n; the first of them in a path sits right under the interface.
fn is_hid_name(part: &str) -> bool {
    part.matches(':').count() == 2 && part.starts_with("000") && part.contains('.') && part.len() == 19
}

/// Every device answering behind one node: the node itself (direct or Bluetooth) or a receiver's paired slots.
/// Each is handed over as soon as it is known, as a silent slot takes a while to give up on.
pub fn open_node(api: &HidApi, info: &DeviceInfo, skip: &[u8], mut found: impl FnMut(HidppClient)) {
    let path: &CStr = info.path();
    for dev_idx in [0xFF, 1, 2, 3, 4, 5, 6] {
        if skip.contains(&dev_idx) {
            if dev_idx == 0xFF {
                break;
            }
            continue;
        }
        let Ok(dev) = api.open_path(path) else { break };
        let mut client = HidppClient::new(dev, dev_idx, info);
        // A device that stops answering part way is left for the next scan rather than half known.
        let usable = client.probe().unwrap_or_else(|e| {
            log::debug!("[HID++] slot {dev_idx} on {path:?} skipped: {e}");
            false
        });
        if usable {
            found(client);
            if dev_idx == 0xFF {
                break;
            }
        }
    }
}

impl HidppClient {
    /// Reads which features this slot has. False when nothing usable answers. Writes nothing.
    fn probe(&mut self) -> Result<bool> {
        self.reprog_idx = self.find_feature(FEAT_REPROG_V4)?;
        if self.reprog_idx.is_none() {
            return Ok(false);
        }
        self.dpi_idx = self.find_feature(FEAT_ADJ_DPI)?;
        self.smart_shift_idx = self.find_feature(FEAT_SMART_SHIFT_ENHANCED)?;
        self.smart_shift_enhanced = self.smart_shift_idx.is_some();
        if !self.smart_shift_enhanced {
            self.smart_shift_idx = self.find_feature(FEAT_SMART_SHIFT)?;
        }
        self.backlight_idx = self.find_feature(FEAT_BACKLIGHT2)?;
        self.battery_idx = self.find_feature(FEAT_UNIFIED_BATTERY)?;
        if self.battery_idx.is_none() {
            self.battery_legacy_idx = self.find_feature(FEAT_BATTERY_STATUS)?;
            if self.battery_legacy_idx.is_none() {
                self.battery_voltage_idx = self.find_feature(FEAT_BATTERY_VOLTAGE)?;
            }
        }
        self.wireless_idx = self.find_feature(FEAT_WIRELESS_STATUS)?;
        // Mice have DPI; what is left is asked what a keyboard can do.
        if self.dpi_idx.is_none() {
            self.hosts_idx = self.find_feature(super::keyboard::FEAT_HOSTS)?;
            self.disable_idx = self.find_feature(super::keyboard::FEAT_DISABLE_KEYS)?;
            self.divertible = self.read_divertible()?;
        }
        if let Some(name) = self.read_name()? {
            self.name = name;
        }
        self.read_identity()?;
        Ok(true)
    }

    fn read_name(&self) -> Result<Option<String>> {
        let Some(idx) = self.find_feature(FEAT_DEVICE_NAME)? else { return Ok(None) };
        let Some(len) = self.request(idx, 0, &[], 1000)?.and_then(|r| r.first().copied()) else { return Ok(None) };
        let len = len as usize;
        let mut name = Vec::new();
        while name.len() < len {
            let Some(part) = self.request(idx, 1, &[name.len() as u8], 1000)? else { return Ok(None) };
            let take = part.len().min(len - name.len());
            if take == 0 {
                break;
            }
            name.extend_from_slice(&part[..take]);
        }
        Ok(String::from_utf8(name).ok())
    }

    /// DeviceInformation: a unit id (the same through any node) and the model's product ids.
    fn read_identity(&mut self) -> Result<()> {
        let Some(idx) = self.find_feature(FEAT_DEVICE_INFO)? else { return Ok(()) };
        let Some(info) = self.request(idx, 0, &[], 1000)? else { return Ok(()) };
        if info.len() >= 13 {
            self.unit_id = info[1..5].iter().map(|b| format!("{b:02x}")).collect();
            for pair in info[7..13].chunks(2) {
                let pid = u16::from_be_bytes([pair[0], pair[1]]);
                if pid != 0 && !self.product_ids.contains(&pid) {
                    self.product_ids.push(pid);
                }
            }
        }
        Ok(())
    }
}
