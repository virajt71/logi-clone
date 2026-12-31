pub mod cache;
pub mod change_host;
pub mod device;
pub mod diversion;
pub mod keyboard;
pub mod link;
pub mod mouse;
pub mod pairing;
pub mod port;
pub mod protocol;
pub mod receiver;
pub mod status;

#[cfg(test)]
pub mod fake;
#[cfg(test)]
mod port_tests;

use anyhow::{anyhow, Result};
use hidapi::DeviceInfo;

use self::port::Port;
use std::collections::VecDeque;
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::Mutex;

use self::diversion::{CID_GESTURE, CID_MODE_SHIFT};
use self::protocol::*;

/// The most reports taken from one device in one turn of the loop.
const MOST_READS: usize = 256;

#[derive(Debug, PartialEq)]
pub enum HidppEvent {
    GestureDown,
    GestureUp,
    GestureMove {
        dx: i16,
        dy: i16,
    },
    ModeShiftDown,
    ModeShiftUp,
    /// Movement while a diverted middle, back or forward button gestures.
    ButtonMove {
        dx: i16,
        dy: i16,
    },
    /// Notches of a diverted thumb wheel, positive to the right.
    Thumb(i32),
    /// The main wheel turned, while it is reported to us. In 120ths of a notch, as `Thumb` is.
    Wheel(i32),
    /// A diverted keyboard key or mouse button, by the app's id for it.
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
    /// None when the device gives only a level, or nothing.
    pub percentage: Option<u8>,
    /// "critical", "low", "good" or "full", where the device reports one.
    pub level: Option<&'static str>,
    pub status: String,
}

pub struct HidppClient {
    pub(crate) device: Option<Box<dyn Port + Send>>,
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
    pub(crate) wheel_idx: Option<u8>,
    pub(crate) thumb_idx: Option<u8>,
    pub(crate) mouse: mouse::MouseState,
    pub(crate) gesture_diverted: bool,
    pub(crate) mode_shift_diverted: bool,
    pub(crate) gesture_held: bool,
    pub(crate) mode_shift_held: bool,
    pub(crate) hosts_idx: Option<u8>,
    pub(crate) change_host_idx: Option<u8>,
    /// Which computer it is on, for a device that can be sent to another.
    pub host: Option<change_host::Host>,
    pub(crate) disable_idx: Option<u8>,
    /// The Fn swap this keyboard has, by feature id and index, and its platform switch.
    pub(crate) fn_swap: Option<(u16, u8)>,
    pub(crate) platform_idx: Option<u8>,
    /// Keyboard controls that can be diverted, those that are, and those held down.
    pub(crate) divertible: Vec<u16>,
    pub(crate) diverted: Vec<u16>,
    pub(crate) held: Vec<u16>,
    /// Set for keyboards, once read.
    pub keyboard: Option<keyboard::KeyboardState>,
    /// Where DeviceInformation is, which says which device this is.
    pub(crate) device_info_idx: Option<u8>,
    /// Taken from what was read last time, so its state is still to be read again.
    pub restored: bool,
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
    /// Whether the device can be reached now. A receiver keeps a paired device's place while it is away.
    pub online: bool,
    /// A drop of the radio link that has not lasted long enough to count.
    pub(crate) link: link::Link,
    /// The code of the last refusal, for the log.
    pub(crate) last_error: AtomicU8,
    /// Numbers this handle's requests, so that each answer can be told from the ones before it.
    pub(crate) next_sw: AtomicU8,
    /// Status questions sent since the last answer.
    pub(crate) unanswered: u8,
    /// Status questions sent since anything at all came from the device, a refusal included.
    pub(crate) silent: u8,
    /// Something has come from it since it was opened.
    pub(crate) heard_since_open: bool,
    /// Reports received while waiting for a synchronous reply, replayed by `poll_events`.
    pub(crate) pending_reports: Mutex<VecDeque<Vec<u8>>>,
}

/// How many handles have been made.
static HANDLES: AtomicU8 = AtomicU8::new(0);

impl HidppClient {
    fn new(device: Box<dyn Port + Send>, dev_idx: u8, info: &DeviceInfo) -> Self {
        let mut client = Self::with_port(device, dev_idx);
        client.receiver = Some(info.product_id()).filter(|pid| receiver::RECEIVERS.contains(pid));
        client.connection = status::connection(info.product_id(), info.bus_type(), device::behind_a_receiver(info));
        client.name = info.product_string().unwrap_or("Unknown").to_string();
        client.path = info.path().to_string_lossy().to_string();
        client.product_ids = vec![info.product_id()];
        client
    }

    /// A device reached over `device`, with nothing known about it yet.
    pub(crate) fn with_port(device: Box<dyn Port + Send>, dev_idx: u8) -> Self {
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
            wheel_idx: None,
            thumb_idx: None,
            mouse: mouse::MouseState::default(),
            gesture_diverted: false,
            mode_shift_diverted: false,
            gesture_held: false,
            mode_shift_held: false,
            hosts_idx: None,
            change_host_idx: None,
            host: None,
            disable_idx: None,
            fn_swap: None,
            platform_idx: None,
            divertible: Vec::new(),
            diverted: Vec::new(),
            held: Vec::new(),
            keyboard: None,
            device_info_idx: None,
            restored: false,
            receiver: None,
            connection: None,
            name: "Unknown".to_string(),
            path: String::new(),
            unit_id: String::new(),
            product_ids: Vec::new(),
            battery: None,
            online: true,
            link: link::Link::default(),
            // Each handle starts elsewhere in the eight, so two on one node seldom agree.
            next_sw: AtomicU8::new(HANDLES.fetch_add(3, Ordering::Relaxed)),
            unanswered: 0,
            last_error: AtomicU8::new(0),
            silent: 0,
            heard_since_open: false,
            pending_reports: Mutex::new(VecDeque::new()),
        }
    }

    /// Takes the device to be away once a drop of its link has lasted.
    pub fn settle_link(&mut self) {
        if self.link.expired(std::time::Instant::now()) {
            log::info!("[HID++] {} went offline", self.name);
            self.lost();
        }
    }

    pub fn is_connected(&self) -> bool {
        self.device.is_some()
    }

    /// Whether a setting written now would arrive.
    pub fn reachable(&self) -> bool {
        self.online && !self.link.is_down()
    }

    fn refused(&self, what: &str) -> anyhow::Error {
        anyhow!("Failed to set {what} (error 0x{:02X})", self.last_error.load(Ordering::Relaxed))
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

    /// Saves an unsolicited or unrelated report seen during a synchronous request so it is not lost.
    pub(crate) fn buffer_report(&self, raw: Vec<u8>) {
        const MAX_PENDING_REPORTS: usize = 64;
        let mut queue = self.pending_reports.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        if queue.len() >= MAX_PENDING_REPORTS {
            queue.pop_front();
        }
        queue.push_back(raw);
    }

    /// Gives the buttons back and closes the node. Offline devices are skipped so shutdown does not stall.
    pub fn close(&mut self) {
        if self.device.is_some() && self.online {
            if let Err(e) = self.set_diversion(false, false).and_then(|()| self.release_mouse()) {
                log::warn!("[HID++] could not release buttons on {}: {e}", self.name);
            } else if let Err(e) = self.set_key_diversion(&[]) {
                log::warn!("[HID++] could not release keys on {}: {e}", self.name);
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
        self.request(idx, 3, &[0x00, hi, lo], 1000)?.map(|_| ()).ok_or_else(|| self.refused("DPI"))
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
            .ok_or_else(|| self.refused("SmartShift"))
    }

    /// Everything that has arrived. Never waits.
    pub fn poll_events(&mut self) -> Vec<HidppEvent> {
        let pending: Vec<Vec<u8>> = {
            let mut queue = self.pending_reports.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
            queue.drain(..).collect()
        };
        let mut events = Vec::new();
        for raw in pending {
            events.extend(self.decode(&raw));
        }
        // All of it, as the loop may not be back for a while; bounded, as a mouse also sends its movement.
        for _ in 0..MOST_READS {
            match self.rx(0) {
                Ok(Some(raw)) => events.extend(self.decode(&raw)),
                Ok(None) => break,
                Err(e) => {
                    log::info!("[HID++] {} disconnected: {e}", self.name);
                    // The node is gone, so there is nothing to release.
                    self.device = None;
                    break;
                }
            }
        }
        events
    }

    fn decode(&mut self, raw: &[u8]) -> Vec<HidppEvent> {
        let mut events = Vec::new();
        if raw.len() < 5 || (raw[0] != SHORT_ID && raw[0] != LONG_ID) || raw[1] != self.dev_idx {
            return events;
        }
        // Even a refusal shows that the node still carries this slot.
        self.silent = 0;
        self.heard_since_open = true;
        if let Some(reply) = self.status_reply(raw) {
            return reply;
        }
        // Receiver notification 0x41: a device connected. Bit 6 of the flags means the link is down.
        if raw[0] == SHORT_ID && raw[2] == 0x41 {
            if raw[4] & 0x40 == 0 {
                match self.link.restored(std::time::Instant::now()) {
                    Some(gap) => log::info!("[HID++] {} dropped for {} ms", self.name, gap.as_millis()),
                    None => log::info!("[HID++] {} is back", self.name),
                }
                self.heard();
                events.push(HidppEvent::Reconnected);
            } else {
                self.link.dropped(std::time::Instant::now());
            }
            return events;
        }
        // An error answers a question. It is no sign of life, even where its bytes look like an event's.
        if is_error_report(raw) {
            return events;
        }
        let (feat, func, sw) = (raw[2], raw[3] >> 4, raw[3] & 0x0F);
        let params = &raw[4..];
        // Unsolicited events carry software id 0; anything else answers a request (ours or another program's).
        if sw != 0 {
            return events;
        }
        let back = self.heard();
        // The device's own notice that it has reconnected; it arrives whichever node we opened.
        if back || (Some(feat) == self.wireless_idx && func == 0) {
            events.push(HidppEvent::Reconnected);
        }
        let battery_event = Some(feat) == self.battery_idx || Some(feat) == self.battery_legacy_idx;
        if battery_event && func == 0 {
            if let Some(reading) = self.parse_battery(params) {
                events.push(HidppEvent::Battery(reading));
            }
        }
        if Some(feat) == self.backlight_idx {
            events.push(HidppEvent::BacklightChanged);
        }
        if Some(feat) == self.wheel_idx && func == 0 {
            events.extend(self.wheel_turned(params));
        }
        if Some(feat) == self.thumb_idx && func == 0 {
            events.extend(self.thumb_turned(params));
        }
        if Some(feat) != self.reprog_idx {
            return events;
        }
        if func == 1 && params.len() >= 4 {
            let dx = i16::from_be_bytes([params[0], params[1]]);
            let dy = i16::from_be_bytes([params[2], params[3]]);
            if self.gesture_held {
                events.push(HidppEvent::GestureMove { dx, dy });
            } else if self.gesturing_button_held() {
                events.push(HidppEvent::ButtonMove { dx, dy });
            }
        } else if func == 0 {
            let held: Vec<u16> =
                params.as_chunks::<2>().0.iter().map(|&c| u16::from_be_bytes(c)).take_while(|&c| c != 0).collect();
            let gesture = held.contains(&CID_GESTURE);
            if gesture != self.gesture_held {
                self.gesture_held = gesture;
                events.push(if gesture { HidppEvent::GestureDown } else { HidppEvent::GestureUp });
            }
            let mode_shift = held.contains(&CID_MODE_SHIFT);
            if mode_shift && !self.mode_shift_held {
                events.push(HidppEvent::ModeShiftDown);
            }
            if !mode_shift && self.mode_shift_held {
                events.push(HidppEvent::ModeShiftUp);
            }
            self.mode_shift_held = mode_shift;
            for &cid in &self.diverted {
                let (now, before) = (held.contains(&cid), self.held.contains(&cid));
                if let (true, Some(id)) = (now != before, keyboard::key_of(cid)) {
                    events.push(HidppEvent::Key { id, down: now });
                }
            }
            events.extend(self.mouse_button_events(&held));
            self.held = held;
        }
        events
    }
}

/// HID++ 2.0 marks an error with feature 0xFF, a receiver (HID++ 1.0) with 0x8F.
pub(crate) fn is_error_report(raw: &[u8]) -> bool {
    matches!(raw.get(2), Some(0x8F | 0xFF))
}

/// The slot a receiver says has just come into reach, from its connection notice.
pub(crate) fn slot_come_back(raw: &[u8]) -> Option<u8> {
    (raw.len() >= 7 && raw[0] == SHORT_ID && raw[2] == 0x41 && raw[4] & 0x40 == 0).then(|| raw[1])
}

impl Drop for HidppClient {
    fn drop(&mut self) {
        self.close();
    }
}

#[cfg(test)]
mod tests;
