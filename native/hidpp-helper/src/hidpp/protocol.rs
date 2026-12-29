use super::HidppClient;
use anyhow::{anyhow, Result};
use std::sync::atomic::{AtomicU8, Ordering};
use std::time::{Duration, Instant};

pub const LOGI_VID: u16 = 0x046D;
pub const SHORT_ID: u8 = 0x10;
pub const LONG_ID: u8 = 0x11;
pub const LONG_LEN: usize = 20;

pub const FEAT_IROOT: u16 = 0x0000;
pub const FEAT_REPROG_V4: u16 = 0x1B04;
pub const FEAT_ADJ_DPI: u16 = 0x2201;
pub const FEAT_SMART_SHIFT: u16 = 0x2110;
pub const FEAT_SMART_SHIFT_ENHANCED: u16 = 0x2111;
pub const FEAT_DEVICE_INFO: u16 = 0x0003;
pub const FEAT_DEVICE_NAME: u16 = 0x0005;
pub const FEAT_WIRELESS_STATUS: u16 = 0x1D4B;
pub const FEAT_BACKLIGHT2: u16 = 0x1982;
pub const FEAT_UNIFIED_BATTERY: u16 = 0x1004;
pub const FEAT_BATTERY_STATUS: u16 = 0x1000;
pub const FEAT_BATTERY_VOLTAGE: u16 = 0x1001;

impl HidppClient {
    pub(crate) fn tx(&self, feat: u8, func: u8, sw: u8, params: &[u8]) -> Result<()> {
        let dev = self.device.as_ref().ok_or_else(|| anyhow!("Device closed"))?;
        let mut buf = [0u8; LONG_LEN + 1];
        buf[1] = LONG_ID;
        buf[2] = self.dev_idx;
        buf[3] = feat;
        buf[4] = ((func & 0x0F) << 4) | sw;

        for (i, &val) in params.iter().enumerate() {
            if i + 5 < buf.len() {
                buf[i + 5] = val;
            }
        }

        // A receiver now and then stalls a write that goes through a moment later.
        let mut sent = dev.write(&buf[1..]);
        for _ in 0..3 {
            if sent.is_ok() {
                break;
            }
            std::thread::sleep(Duration::from_millis(20));
            sent = dev.write(&buf[1..]);
        }
        sent?;
        Ok(())
    }

    pub fn rx(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>> {
        let dev = self.device.as_ref().ok_or_else(|| anyhow!("Device closed"))?;
        let mut buf = [0u8; 64];
        let bytes_read = dev.read_timeout(&mut buf, timeout_ms)?;
        if bytes_read > 0 {
            Ok(Some(buf[..bytes_read].to_vec()))
        } else {
            Ok(None)
        }
    }

    /// Sends a request and waits for the reply from the same device slot: its data, None if the device
    /// answered with an error, or Err if it did not answer in time.
    pub fn request(&self, feat: u8, func: u8, params: &[u8], timeout_ms: u64) -> Result<Option<Vec<u8>>> {
        self.exchange(feat, func, params, timeout_ms, timeout_ms)
    }

    /// For the first request of a change. A keyboard left alone for a few seconds drops what reaches it
    /// while its radio wakes, so the request is sent again until it answers. Only for requests that do no
    /// harm when they arrive twice.
    pub fn request_waking(&self, feat: u8, func: u8, params: &[u8]) -> Result<Option<Vec<u8>>> {
        self.exchange(feat, func, params, 2500, 250)
    }

    fn exchange(&self, feat: u8, func: u8, params: &[u8], timeout_ms: u64, resend_ms: u64) -> Result<Option<Vec<u8>>> {
        // A new software id each time, shared by every handle, so a late reply or one meant for another
        // thread is never taken for this request's. Events use id 0.
        static NEXT_SW: AtomicU8 = AtomicU8::new(0);
        let sw = 0x08 + NEXT_SW.fetch_add(1, Ordering::Relaxed) % 8;
        self.tx(feat, func, sw, params)?;
        let deadline = Instant::now() + Duration::from_millis(timeout_ms);
        let fsw = ((func & 0x0F) << 4) | sw;
        let mut resend = Instant::now() + Duration::from_millis(resend_ms);

        while Instant::now() < deadline {
            if Instant::now() >= resend {
                self.tx(feat, func, sw, params)?;
                resend += Duration::from_millis(resend_ms);
            }
            let timeout = deadline.saturating_duration_since(Instant::now()).as_millis() as i32;
            if let Some(raw) = self.rx(timeout.min(100))? {
                match classify_reply(&raw, self.dev_idx, feat, fsw) {
                    Reply::Data(data) => {
                        crate::timing::first_reply();
                        return Ok(Some(data));
                    }
                    Reply::Error(code) => {
                        self.last_error.store(code, Ordering::Relaxed);
                        log::debug!("[HID++] error 0x{code:02X} from slot {}", self.dev_idx);
                        return Ok(None);
                    }
                    Reply::Other => self.buffer_report(raw),
                }
            }
        }
        Err(anyhow!("no reply from slot {}", self.dev_idx))
    }

    /// The index of a feature, or None if this device does not have it.
    pub fn find_feature(&self, feature_id: u16) -> Result<Option<u8>> {
        self.lookup(feature_id, 1500)
    }

    /// `find_feature` for the first question to a slot: a device just waking drops it, so it is asked again.
    /// A slot with nothing in it says so at once.
    pub fn find_feature_waking(&self, feature_id: u16) -> Result<Option<u8>> {
        self.lookup(feature_id, 250)
    }

    fn lookup(&self, feature_id: u16, resend_ms: u64) -> Result<Option<u8>> {
        let [hi, lo] = feature_id.to_be_bytes();
        let reply = self.exchange(FEAT_IROOT as u8, 0, &[hi, lo, 0x00], 1500, resend_ms)?;
        Ok(reply.and_then(|r| r.first().copied()).filter(|&index| index != 0))
    }
}

#[derive(Debug, PartialEq)]
pub enum Reply {
    Data(Vec<u8>),
    Error(u8),
    /// Another device's traffic, an event, or a reply to someone else's request.
    Other,
}

/// Decides whether a report answers the request `feat`/`fsw` sent to slot `dev_idx`. Errors come as
/// HID++ 2.0 `[id, idx, 0xFF, feat, fsw, code]` or HID++ 1.0 `[0x10, idx, 0x8F, feat, fsw, code]`.
pub fn classify_reply(raw: &[u8], dev_idx: u8, feat: u8, fsw: u8) -> Reply {
    if raw.len() < 4 || (raw[0] != SHORT_ID && raw[0] != LONG_ID) || raw[1] != dev_idx {
        return Reply::Other;
    }
    if raw[2] == 0xFF || raw[2] == 0x8F {
        return if raw.len() > 5 && raw[3] == feat && raw[4] == fsw { Reply::Error(raw[5]) } else { Reply::Other };
    }
    if raw[2] == feat && raw[3] == fsw {
        Reply::Data(raw[4..].to_vec())
    } else {
        Reply::Other
    }
}

/// Charge-status label for the unified battery feature's status byte.
pub fn unified_battery_status_label(status: u8) -> String {
    match status {
        0 => "discharging".into(),
        1 => "charging".into(),
        2 => "charging_nearly_full".into(),
        3 => "full".into(),
        4 => "charging_slow".into(),
        5 => "invalid_battery".into(),
        6 => "thermal_error".into(),
        7 => "charging_error".into(),
        _ => "unknown".into(),
    }
}

/// Status label for the 0x1001 voltage-battery status byte.
/// Values mirror the HID++ 2.0 `batteryVoltageStatus` usage (OpenLogi's
/// `BatteryVoltageStatus` enum): discharging, charging, fast charge, full,
/// slow charge, invalid, thermal error, charging error.
pub fn voltage_battery_status_label(status: u8) -> &'static str {
    match status {
        0 => "discharging",
        1 => "charging",
        2 => "charging_fast",
        3 => "full",
        4 => "charging_slow",
        5 => "invalid_battery",
        6 => "thermal_error",
        7 => "charging_error",
        _ => "unknown",
    }
}

/// Decode a 0x1001 `getBatteryInfo` response into (millivolts, status_label).
///
/// Conservative format assumption: [voltage_msb, voltage_lsb, status_byte].
/// This matches common HID++ 0x1001 implementations; verify against a real
/// G-series device before trusting the exact byte order (log raw bytes at
/// debug level in the caller if unsure).
pub fn parse_voltage_battery(payload: &[u8]) -> Option<(u16, &'static str)> {
    if payload.len() < 2 {
        return None;
    }
    let mv = ((payload[0] as u16) << 8) | payload[1] as u16;
    let status = if payload.len() >= 3 { voltage_battery_status_label(payload[2]) } else { "unknown" };
    Some((mv, status))
}

/// Charge-status label for the legacy battery feature's (0x1000) status byte.
pub fn legacy_status_label(status: u8) -> String {
    match status {
        0 => "discharging".into(),
        1 => "recharging".into(),
        2 => "almost_full".into(),
        3 => "full".into(),
        4 => "slow_recharge".into(),
        5 => "invalid_battery".into(),
        6 => "thermal_error".into(),
        7 => "other".into(),
        _ => "unknown".into(),
    }
}
