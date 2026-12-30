//! What the app shows for each device: its battery, how it is connected and whether it can be reached.

use super::protocol::*;
use super::{BatteryReading, HidppClient, HidppEvent};
use hidapi::BusType;

/// The software id of the status question. Its answer is read with the events, so asking never holds up the
/// mouse; other requests use 8 to 15, and events 0.
const STATUS_SW: u8 = 0x07;
/// What a receiver says of a device it cannot reach: connection failed, unknown device, unreachable.
const AWAY: [u8; 3] = [0x04, 0x08, 0x09];
/// A sleeping device drops a question or two; past this it is taken to be away.
const PATIENCE: u8 = 3;
/// This many in a row with nothing back at all, and the handle itself is taken to be no good.
const STUCK: u8 = 6;

/// "bolt", "unifying", "receiver" (another kind of receiver), "bluetooth" or "usb"; None when it cannot be told.
pub fn connection(product: u16, bus: BusType, behind_receiver: bool) -> Option<&'static str> {
    match (product, bus) {
        (super::receiver::BOLT, _) => Some("bolt"),
        (super::receiver::UNIFYING | super::receiver::UNIFYING_OLD, _) => Some("unifying"),
        (_, BusType::Bluetooth) => Some("bluetooth"),
        (0xC500..=0xC5FF, BusType::Usb) => Some("receiver"),
        // The node a receiver's driver adds for a device looks like USB, and is not a cable.
        (_, BusType::Usb) if !behind_receiver => Some("usb"),
        _ => None,
    }
}

fn level_of(level: u8) -> Option<&'static str> {
    match level {
        1 => Some("critical"),
        2 => Some("low"),
        4 => Some("good"),
        8 => Some("full"),
        _ => None,
    }
}

/// Only what the device itself reports: a level or a voltage is not turned into a percentage.
fn reading(feature: u16, data: &[u8]) -> Option<BatteryReading> {
    let percent = |p: u8| (1..=100).contains(&p).then_some(p);
    Some(match feature {
        FEAT_UNIFIED_BATTERY => BatteryReading {
            status: unified_battery_status_label(*data.get(2)?),
            percentage: percent(data[0]),
            level: level_of(data[1]),
        },
        FEAT_BATTERY_STATUS => {
            BatteryReading { status: legacy_status_label(*data.get(2)?), percentage: percent(data[0]), level: None }
        }
        _ => BatteryReading { status: parse_voltage_battery(data)?.1.to_string(), percentage: None, level: None },
    })
}

impl HidppClient {
    /// The feature and function that answer with the battery, or with just a sign of life.
    fn status_question(&self) -> (u8, u8) {
        match (self.battery_idx, self.battery_legacy_idx, self.battery_voltage_idx) {
            (Some(idx), _, _) => (idx, 1),
            (_, Some(idx), _) => (idx, 0),
            (_, _, Some(idx)) => (idx, 1),
            _ => (FEAT_IROOT as u8, 1),
        }
    }

    pub(crate) fn parse_battery(&self, data: &[u8]) -> Option<BatteryReading> {
        let feature = if self.battery_idx.is_some() {
            FEAT_UNIFIED_BATTERY
        } else if self.battery_legacy_idx.is_some() {
            FEAT_BATTERY_STATUS
        } else {
            self.battery_voltage_idx?;
            FEAT_BATTERY_VOLTAGE
        };
        reading(feature, data)
    }

    pub fn read_battery(&self) -> Option<BatteryReading> {
        self.battery_idx.or(self.battery_legacy_idx).or(self.battery_voltage_idx)?;
        let (feat, func) = self.status_question();
        self.parse_battery(&self.request(feat, func, &[0; 3], 1000).ok()??)
    }

    /// Asks without waiting; `poll_events` takes the answer in.
    pub fn ask_status(&mut self) {
        if self.unanswered >= PATIENCE {
            self.lost();
        }
        self.unanswered = self.unanswered.saturating_add(1);
        self.silent = self.silent.saturating_add(1);
        let (feat, func) = self.status_question();
        if let Err(e) = self.tx(feat, func, STATUS_SW, &[0; 3]) {
            log::debug!("[HID++] could not ask {}: {e}", self.name);
        }
    }

    /// Whether nothing has come back for so long that the node is to be opened again.
    pub fn stuck(&self) -> bool {
        self.silent > STUCK
    }

    /// The device has spoken. True when it had been away.
    pub(crate) fn heard(&mut self) -> bool {
        self.unanswered = 0;
        !std::mem::replace(&mut self.online, true)
    }

    /// Nothing read from a device that is away is still true.
    pub(crate) fn lost(&mut self) {
        self.online = false;
        self.battery = None;
    }

    /// The events from an answer to the status question, or None for any other report.
    pub(crate) fn status_reply(&mut self, raw: &[u8]) -> Option<Vec<HidppEvent>> {
        let (feat, func) = self.status_question();
        let fsw = (func << 4) | STATUS_SW;
        if raw[2] == 0xFF || raw[2] == 0x8F {
            if raw.len() < 6 || raw[3] != feat || raw[4] != fsw {
                return None;
            }
            if AWAY.contains(&raw[5]) {
                self.lost();
            }
            return Some(Vec::new());
        }
        if raw[2] != feat || raw[3] != fsw {
            return None;
        }
        // A device back from being away may have forgotten what it was told.
        let mut events: Vec<HidppEvent> = self.heard().then_some(HidppEvent::Reconnected).into_iter().collect();
        events.extend(self.parse_battery(&raw[4..]).map(HidppEvent::Battery));
        Some(events)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_battery_says_only_what_the_device_reported() {
        let read = |feature, data: &[u8]| reading(feature, data).map(|b| (b.percentage, b.level, b.status));
        assert_eq!(read(FEAT_UNIFIED_BATTERY, &[80, 4, 1]), Some((Some(80), Some("good"), "charging".into())));
        // Only a level: no percentage is made up for it.
        assert_eq!(read(FEAT_UNIFIED_BATTERY, &[0, 2, 0]), Some((None, Some("low"), "discharging".into())));
        assert_eq!(read(FEAT_BATTERY_STATUS, &[0, 0, 1]), Some((None, None, "recharging".into())));
        assert_eq!(read(FEAT_BATTERY_VOLTAGE, &[0x0F, 0xA0, 1]), Some((None, None, "charging".into())));
        assert_eq!(read(FEAT_UNIFIED_BATTERY, &[80, 4]), None);
    }

    #[test]
    fn the_connection_is_the_way_in_that_is_in_use() {
        assert_eq!(connection(0xC548, BusType::Usb, false), Some("bolt"));
        assert_eq!(connection(0xC52B, BusType::Usb, false), Some("unifying"));
        assert_eq!(connection(0xB023, BusType::Bluetooth, false), Some("bluetooth"));
        assert_eq!(connection(0xC539, BusType::Usb, false), Some("receiver"));
        assert_eq!(connection(0xC08B, BusType::Usb, false), Some("usb"));
        assert_eq!(connection(0x4082, BusType::Usb, true), None);
    }
}
