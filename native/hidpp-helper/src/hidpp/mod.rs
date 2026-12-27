pub mod device;
pub mod diversion;
pub mod keyboard;
pub mod protocol;
pub mod receiver;

use anyhow::{anyhow, Result};
use hidapi::{DeviceInfo, HidDevice};

use self::diversion::{CID_GESTURE, CID_MODE_SHIFT};
use self::protocol::*;

#[derive(Debug, PartialEq)]
pub enum HidppEvent {
    GestureDown,
    GestureUp,
    GestureMove {
        dx: i16,
        dy: i16,
    },
    ModeShiftDown,
    /// A diverted keyboard key, by the app's id for it.
    Key {
        id: &'static str,
        down: bool,
    },
    /// The backlight was changed on the keyboard itself.
    BacklightChanged,
    /// The device woke or reconnected and has forgotten its diversions and settings.
    Reconnected,
    Battery(BatteryReading),
}

#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
pub struct BatteryReading {
    pub percentage: u8,
    pub status: String,
}

pub struct HidppClient {
    pub(crate) device: Option<HidDevice>,
    pub dev_idx: u8,
    pub(crate) reprog_idx: Option<u8>,
    pub(crate) dpi_idx: Option<u8>,
    pub(crate) smart_shift_idx: Option<u8>,
    pub(crate) smart_shift_enhanced: bool,
    pub(crate) backlight_idx: Option<u8>,
    pub(crate) battery_idx: Option<u8>,
    pub(crate) battery_legacy_idx: Option<u8>,
    pub(crate) battery_voltage_idx: Option<u8>,
    pub(crate) wireless_idx: Option<u8>,
    pub(crate) gesture_diverted: bool,
    pub(crate) mode_shift_diverted: bool,
    pub(crate) gesture_held: bool,
    pub(crate) mode_shift_held: bool,
    pub(crate) hosts_idx: Option<u8>,
    pub(crate) disable_idx: Option<u8>,
    /// Keyboard controls that can be diverted, those that are, and those held down.
    pub(crate) divertible: Vec<u16>,
    pub(crate) diverted: Vec<u16>,
    pub(crate) held: Vec<u16>,
    /// Set for keyboards, once read.
    pub keyboard: Option<keyboard::KeyboardState>,
    /// The receiver this device is paired to, by product id.
    pub receiver: Option<u16>,
    /// How it is connected: "bolt", "unifying", "bluetooth" or "usb".
    pub connection: Option<&'static str>,
    pub name: String,
    pub path: String,
    pub unit_id: String,
    /// Product ids this device can appear under as an input device.
    pub product_ids: Vec<u16>,
    pub battery: Option<BatteryReading>,
    /// How many more times to try writing the settings, after a write that failed.
    pub retries: u8,
}

impl HidppClient {
    fn new(device: HidDevice, dev_idx: u8, info: &DeviceInfo) -> Self {
        HidppClient {
            device: Some(device),
            dev_idx,
            reprog_idx: None,
            dpi_idx: None,
            smart_shift_idx: None,
            smart_shift_enhanced: false,
            backlight_idx: None,
            battery_idx: None,
            battery_legacy_idx: None,
            battery_voltage_idx: None,
            wireless_idx: None,
            gesture_diverted: false,
            mode_shift_diverted: false,
            gesture_held: false,
            mode_shift_held: false,
            hosts_idx: None,
            disable_idx: None,
            divertible: Vec::new(),
            diverted: Vec::new(),
            held: Vec::new(),
            keyboard: None,
            receiver: Some(info.product_id()).filter(|pid| [receiver::BOLT, receiver::UNIFYING].contains(pid)),
            connection: match (info.product_id(), info.bus_type()) {
                (receiver::BOLT, _) => Some("bolt"),
                (receiver::UNIFYING, _) => Some("unifying"),
                (_, hidapi::BusType::Bluetooth) => Some("bluetooth"),
                (_, hidapi::BusType::Usb) => Some("usb"),
                _ => None,
            },
            name: info.product_string().unwrap_or("Unknown").to_string(),
            path: info.path().to_string_lossy().to_string(),
            unit_id: String::new(),
            product_ids: vec![info.product_id()],
            battery: None,
            retries: 0,
        }
    }

    pub fn is_connected(&self) -> bool {
        self.device.is_some()
    }

    pub fn is_mouse(&self) -> bool {
        self.dpi_idx.is_some()
    }

    pub fn has_backlight(&self) -> bool {
        self.backlight_idx.is_some()
    }

    pub fn has_smart_shift(&self) -> bool {
        self.smart_shift_idx.is_some()
    }

    /// Gives the buttons back and closes the node.
    pub fn close(&mut self) {
        if self.device.is_some() {
            if let Err(e) = self.set_diversion(false, false).and_then(|()| self.set_key_diversion(&[])) {
                log::warn!("[HID++] could not release buttons on {}: {e}", self.name);
            }
        }
        self.device = None;
    }

    pub fn read_dpi(&self) -> Option<u16> {
        let resp = self.request(self.dpi_idx?, 2, &[0x00], 1000).ok()??;
        Some(u16::from_be_bytes([*resp.get(1)?, *resp.get(2)?]))
    }

    pub fn set_dpi(&self, dpi: u16) -> Result<()> {
        let idx = self.dpi_idx.ok_or_else(|| anyhow!("DPI not supported"))?;
        let [hi, lo] = dpi.to_be_bytes();
        self.request(idx, 3, &[0x00, hi, lo], 1000)?.map(|_| ()).ok_or_else(|| anyhow!("Failed to set DPI"))
    }

    /// [wheel mode (1 free spin, 2 ratchet), auto-disengage threshold].
    pub fn read_smart_shift(&self) -> Option<[u8; 2]> {
        let read_fn = if self.smart_shift_enhanced { 1 } else { 0 };
        let resp = self.request(self.smart_shift_idx?, read_fn, &[], 1000).ok()??;
        Some([*resp.first()?, *resp.get(1)?])
    }

    pub fn set_smart_shift(&self, mode: u8, threshold: u8) -> Result<()> {
        let idx = self.smart_shift_idx.ok_or_else(|| anyhow!("SmartShift not supported"))?;
        let write_fn = if self.smart_shift_enhanced { 2 } else { 1 };
        self.request(idx, write_fn, &[mode, threshold, 0x00], 1000)?
            .map(|_| ())
            .ok_or_else(|| anyhow!("Failed to set SmartShift"))
    }

    /// Tries the unified (0x1004), legacy (0x1000) then voltage (0x1001) battery features.
    pub fn read_battery(&self) -> Option<BatteryReading> {
        if let Some(idx) = self.battery_idx {
            let resp = self.request(idx, 1, &[0; 3], 1000).ok()??;
            let (percentage, _, status) = parse_unified_battery_full(&resp)?;
            return Some(BatteryReading { percentage, status });
        }
        if let Some(idx) = self.battery_legacy_idx {
            let resp = self.request(idx, 0, &[0; 3], 1000).ok()??;
            let status = resp.get(2).map(|&s| legacy_status_label(s)).unwrap_or_default();
            return Some(BatteryReading { percentage: *resp.first()?, status });
        }
        let resp = self.request(self.battery_voltage_idx?, 1, &[0; 3], 1000).ok()??;
        let (mv, status) = parse_voltage_battery(&resp)?;
        Some(BatteryReading { percentage: voltage_to_battery_percent(mv), status: status.to_string() })
    }

    pub fn poll_events(&mut self, timeout_ms: i32) -> Vec<HidppEvent> {
        match self.rx(timeout_ms) {
            Ok(Some(raw)) => self.decode(&raw),
            Ok(None) => Vec::new(),
            Err(e) => {
                log::info!("[HID++] {} disconnected: {e}", self.name);
                // The node is gone, so there is nothing to release.
                self.device = None;
                Vec::new()
            }
        }
    }

    fn decode(&mut self, raw: &[u8]) -> Vec<HidppEvent> {
        let mut events = Vec::new();
        if raw.len() < 5 || (raw[0] != SHORT_ID && raw[0] != LONG_ID) || raw[1] != self.dev_idx {
            return events;
        }
        // Receiver notification 0x41: a device connected. Bit 6 of the flags means the link is down.
        if raw[0] == SHORT_ID && raw[2] == 0x41 {
            if raw[4] & 0x40 == 0 {
                events.push(HidppEvent::Reconnected);
            }
            return events;
        }
        let (feat, func, sw) = (raw[2], raw[3] >> 4, raw[3] & 0x0F);
        let params = &raw[4..];
        // Unsolicited events carry software id 0; anything else answers a request (ours or another program's).
        if sw != 0 {
            return events;
        }
        // The device's own notice that it has reconnected; it arrives whichever node we opened.
        if Some(feat) == self.wireless_idx && func == 0 {
            events.push(HidppEvent::Reconnected);
        }
        if Some(feat) == self.battery_idx && func == 0 {
            if let Some((percentage, _, status)) = parse_unified_battery_full(params) {
                events.push(HidppEvent::Battery(BatteryReading { percentage, status }));
            }
        }
        if Some(feat) == self.backlight_idx {
            events.push(HidppEvent::BacklightChanged);
        }
        if Some(feat) != self.reprog_idx {
            return events;
        }
        if func == 1 && self.gesture_held && params.len() >= 4 {
            let dx = i16::from_be_bytes([params[0], params[1]]);
            let dy = i16::from_be_bytes([params[2], params[3]]);
            events.push(HidppEvent::GestureMove { dx, dy });
        } else if func == 0 {
            let held: Vec<u16> =
                params.chunks_exact(2).map(|c| u16::from_be_bytes([c[0], c[1]])).take_while(|&c| c != 0).collect();
            let gesture = held.contains(&CID_GESTURE);
            if gesture != self.gesture_held {
                self.gesture_held = gesture;
                events.push(if gesture { HidppEvent::GestureDown } else { HidppEvent::GestureUp });
            }
            let mode_shift = held.contains(&CID_MODE_SHIFT);
            if mode_shift && !self.mode_shift_held {
                events.push(HidppEvent::ModeShiftDown);
            }
            self.mode_shift_held = mode_shift;
            for &cid in &self.diverted {
                let (now, before) = (held.contains(&cid), self.held.contains(&cid));
                if let (true, Some(id)) = (now != before, keyboard::key_of(cid)) {
                    events.push(HidppEvent::Key { id, down: now });
                }
            }
            self.held = held;
        }
        events
    }
}

impl Drop for HidppClient {
    fn drop(&mut self) {
        self.close();
    }
}

#[cfg(test)]
mod tests;
