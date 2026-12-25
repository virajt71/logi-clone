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

/// Every device answering behind one node: the node itself (direct or Bluetooth) or a receiver's paired slots.
pub fn open_node(api: &HidApi, info: &DeviceInfo, skip: &[u8]) -> Vec<HidppClient> {
    let path: &CStr = info.path();
    let mut found = Vec::new();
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
            found.push(client);
            if dev_idx == 0xFF {
                break;
            }
        }
    }
    found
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
