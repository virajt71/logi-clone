//! Unpairing a device from a Bolt or Unifying receiver: HID++ 1.0 registers, as Solaar uses them. The receiver
//! answers these itself, so the device need not be awake.

use super::protocol::{LONG_ID, LONG_LEN, SHORT_ID};
use super::HidppClient;
use anyhow::{anyhow, bail, Result};
use std::time::{Duration, Instant};

pub const BOLT: u16 = 0xC548;
pub const UNIFYING: u16 = 0xC52B;
/// The other product id a Unifying receiver is sold under.
pub const UNIFYING_OLD: u16 = 0xC532;
pub const RECEIVERS: [u16; 3] = [BOLT, UNIFYING, UNIFYING_OLD];

pub(super) const RECEIVER: u8 = 0xFF;
const SHORT_LEN: usize = 7;
pub(super) const SET_REGISTER: u8 = 0x80;
pub(super) const SET_LONG_REGISTER: u8 = 0x82;
pub(super) const GET_LONG_REGISTER: u8 = 0x83;
pub(super) const PAIRING_INFORMATION: u8 = 0xB5;
pub(super) const UNIFYING_PAIRING: u8 = 0xB2;
pub(super) const BOLT_PAIRING: u8 = 0xC1;
const UNPAIR: u8 = 0x03;
const GET_SHORT_REGISTER: u8 = 0x81;
const NOTIFICATIONS: u8 = 0x00;
/// Bit of the second flag byte: say when a device's radio link comes and goes.
const WIRELESS: u8 = 0x01;

/// What the receiver answered: the register's bytes, or the error code it refused with.
pub(super) type Answer = std::result::Result<Vec<u8>, u8>;

/// The raw link to a receiver, apart from the device so that the steps can be tested.
trait Link {
    fn exchange(&self, message: &[u8]) -> Result<Answer>;
}

impl Link for HidppClient {
    fn exchange(&self, message: &[u8]) -> Result<Answer> {
        let dev = self.device.as_ref().ok_or_else(|| anyhow!("Device closed"))?;
        dev.write(message)?;
        let deadline = Instant::now() + Duration::from_secs(2);
        while Instant::now() < deadline {
            if let Some(raw) = self.rx(100)? {
                if let Some(answer) = read_answer(message, &raw) {
                    return Ok(answer);
                }
                self.buffer_report(raw);
            }
        }
        bail!("The receiver did not answer")
    }
}

/// None for a report that answers something else.
pub(super) fn read_answer(message: &[u8], raw: &[u8]) -> Option<Answer> {
    if raw.len() < 7 || (raw[0] != SHORT_ID && raw[0] != LONG_ID) || raw[1] != RECEIVER {
        return None;
    }
    let (sub, register) = (message[2], message[3]);
    if raw[2] == 0x8F {
        return (raw[3] == sub && raw[4] == register).then_some(Err(raw[5]));
    }
    // A read of pairing information repeats which entry was asked for.
    let same_entry = sub != GET_LONG_REGISTER || raw[4] == message[4];
    (raw[2] == sub && raw[3] == register && same_entry).then(|| Ok(raw[4..].to_vec()))
}

pub(super) fn message(sub: u8, register: u8, params: &[u8]) -> Vec<u8> {
    let long = sub == SET_LONG_REGISTER;
    let mut out = vec![0; if long { LONG_LEN } else { SHORT_LEN }];
    out[..4].copy_from_slice(&[if long { LONG_ID } else { SHORT_ID }, RECEIVER, sub, register]);
    out[4..4 + params.len()].copy_from_slice(params);
    out
}

/// The error a receiver answers when asked about an empty slot, as read from both: a Unifying receiver says
/// "invalid value", a Bolt receiver "unknown device".
fn empty_slot_error(receiver: u16) -> u8 {
    if receiver == BOLT {
        0x08
    } else {
        0x03
    }
}

/// The model id paired in a slot, or None when the receiver has nothing there.
fn paired_model(link: &impl Link, receiver: u16, slot: u8) -> Result<Option<u16>> {
    let entry = if receiver == BOLT { 0x50 + slot } else { 0x20 + slot - 1 };
    match link.exchange(&message(GET_LONG_REGISTER, PAIRING_INFORMATION, &[entry]))? {
        Ok(info) => {
            let (hi, lo) = if receiver == BOLT { (info.get(3), info.get(2)) } else { (info.get(3), info.get(4)) };
            Ok(hi.zip(lo).map(|(&hi, &lo)| u16::from_be_bytes([hi, lo])))
        }
        Err(code) if code == empty_slot_error(receiver) => Ok(None),
        Err(code) => bail!("The receiver returned error 0x{code:02X} while checking slot {slot}"),
    }
}

/// Unpairs a slot, but only if the model in it is one of `models`, and succeeds only once the receiver says
/// the slot is empty.
fn unpair_slot(link: &impl Link, receiver: u16, slot: u8, models: &[u16]) -> Result<()> {
    let found = paired_model(link, receiver, slot)?;
    if !found.is_some_and(|model| models.contains(&model)) {
        bail!("The receiver does not list this device where it was found, so nothing was changed");
    }
    let request = if receiver == BOLT {
        message(SET_LONG_REGISTER, BOLT_PAIRING, &[UNPAIR, slot])
    } else {
        message(SET_REGISTER, UNIFYING_PAIRING, &[UNPAIR, slot])
    };
    if let Err(code) = link.exchange(&request)? {
        bail!("The receiver refused to unpair it (error 0x{code:02X})");
    }
    if paired_model(link, receiver, slot)?.is_some() {
        bail!("The receiver still lists the device");
    }
    Ok(())
}

/// Has the receiver say when a device leaves or comes back, as when Easy-Switch moves it to another
/// computer. The receiver forgets this when unplugged.
fn enable_link_notices(link: &impl Link) -> Result<()> {
    let flags = link
        .exchange(&message(GET_SHORT_REGISTER, NOTIFICATIONS, &[]))?
        .map_err(|code| anyhow!("The receiver refused (error 0x{code:02X})"))?;
    let [a, b, c] = [0, 1, 2].map(|i| flags.get(i).copied().unwrap_or(0));
    if b & WIRELESS == 0 {
        link.exchange(&message(SET_REGISTER, NOTIFICATIONS, &[a, b | WIRELESS, c]))?
            .map_err(|code| anyhow!("The receiver refused (error 0x{code:02X})"))?;
    }
    Ok(())
}

/// A receiver's own node, held open to hear which devices come and go, including ones not yet known.
pub struct Listener {
    device: crate::transport::Device,
    pub path: String,
}

impl Link for crate::transport::Device {
    fn exchange(&self, message: &[u8]) -> Result<Answer> {
        self.write(message)?;
        let deadline = Instant::now() + Duration::from_secs(1);
        let mut buf = [0u8; 64];
        while Instant::now() < deadline {
            let n = self.read_timeout(&mut buf, 100)?;
            if let Some(answer) = read_answer(message, &buf[..n]) {
                return Ok(answer);
            }
        }
        bail!("The receiver did not answer")
    }
}

impl Listener {
    pub fn open(api: &hidapi::HidApi, path: &str) -> Result<Listener> {
        let device = crate::transport::open(api, &std::ffi::CString::new(path)?)?;
        if let Err(e) = enable_link_notices(&device) {
            log::warn!("[HID++] {path} may not say when a device leaves: {e}");
        }
        Ok(Listener { device, path: path.to_string() })
    }

    /// The slots that have come into reach since last asked. Never waits.
    pub fn come_back(&self) -> Vec<u8> {
        let mut slots = Vec::new();
        let mut buf = [0u8; 64];
        // A receiver also carries the devices' other reports; a bounded number is read each time.
        for _ in 0..64 {
            match self.device.read_timeout(&mut buf, 0) {
                Ok(n) if n > 0 => slots.extend(super::slot_come_back(&buf[..n])),
                _ => break,
            }
        }
        slots
    }
}

impl HidppClient {
    /// Removes this device's pairing. Fails, changing nothing, when it is not on a receiver.
    pub fn unpair(&self) -> Result<()> {
        let receiver = self.receiver.ok_or_else(|| anyhow!("This device is not paired to a receiver"))?;
        unpair_slot(self, receiver, self.dev_idx, &self.product_ids)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    /// A receiver with one slot filled, noting what is written to it.
    struct Fake {
        model: RefCell<Option<u16>>,
        refuses: bool,
        ignores: bool,
        writes: RefCell<Vec<Vec<u8>>>,
    }

    impl Fake {
        fn new(model: u16) -> Fake {
            Fake { model: RefCell::new(Some(model)), refuses: false, ignores: false, writes: RefCell::default() }
        }
    }

    impl Link for Fake {
        fn exchange(&self, message: &[u8]) -> Result<Answer> {
            if message[2] == GET_LONG_REGISTER {
                // Bolt, unless the Unifying entry was asked for.
                let empty = if message[4] >= 0x50 { 0x08 } else { 0x03 };
                let Some(model) = *self.model.borrow() else { return Ok(Err(empty)) };
                let [hi, lo] = model.to_be_bytes();
                // Bolt's layout, low byte first.
                return Ok(Ok(vec![message[4], 0x01, lo, hi, 0, 0, 0, 0]));
            }
            self.writes.borrow_mut().push(message.to_vec());
            if self.refuses {
                return Ok(Err(0x02));
            }
            if !self.ignores {
                self.model.borrow_mut().take();
            }
            Ok(Ok(vec![0; 3]))
        }
    }

    #[test]
    fn unpairs_only_the_slot_asked_for() {
        let fake = Fake::new(0xB366);
        unpair_slot(&fake, BOLT, 1, &[0xC548, 0xB366]).unwrap();
        let writes = fake.writes.borrow();
        assert_eq!(writes.len(), 1);
        assert_eq!(writes[0][..6], [LONG_ID, 0xFF, 0x82, 0xC1, 0x03, 1]);
        assert_eq!(writes[0].len(), LONG_LEN);
    }

    #[test]
    fn another_device_in_the_slot_is_left_alone() {
        let fake = Fake::new(0xB023);
        assert!(unpair_slot(&fake, BOLT, 1, &[0xB366]).is_err());
        assert!(fake.writes.borrow().is_empty());
    }

    #[test]
    fn unexpected_receiver_error_while_verifying_is_not_treated_as_empty() {
        struct BusyAfterUnpair(RefCell<u8>);
        impl Link for BusyAfterUnpair {
            fn exchange(&self, message: &[u8]) -> Result<Answer> {
                if message[2] == GET_LONG_REGISTER {
                    let mut calls = self.0.borrow_mut();
                    *calls += 1;
                    if *calls == 1 {
                        let [hi, lo] = 0xB366u16.to_be_bytes();
                        return Ok(Ok(vec![message[4], 0x01, lo, hi, 0, 0, 0, 0]));
                    }
                    return Ok(Err(0x0B));
                }
                Ok(Ok(vec![0; 3]))
            }
        }
        let link = BusyAfterUnpair(RefCell::new(0));
        let err = unpair_slot(&link, BOLT, 1, &[0xB366]).unwrap_err().to_string();
        assert!(err.contains("0x0B"), "unexpected error: {err}");
    }

    #[test]
    fn a_refusal_or_a_pairing_that_stays_is_a_failure() {
        let refused = Fake { refuses: true, ..Fake::new(0xB366) };
        assert!(unpair_slot(&refused, BOLT, 1, &[0xB366]).unwrap_err().to_string().contains("refused"));
        let ignored = Fake { ignores: true, ..Fake::new(0xB366) };
        assert!(unpair_slot(&ignored, BOLT, 1, &[0xB366]).unwrap_err().to_string().contains("still lists"));
    }

    #[test]
    fn each_receiver_says_in_its_own_way_that_a_slot_is_empty() {
        let empty = Fake { model: RefCell::new(None), ..Fake::new(0) };
        assert_eq!(paired_model(&empty, BOLT, 1).unwrap(), None);
        assert_eq!(paired_model(&empty, UNIFYING, 1).unwrap(), None);
    }

    #[test]
    fn link_notices_are_turned_on_only_where_they_are_off() {
        struct Flags(u8, RefCell<Vec<Vec<u8>>>);
        impl Link for Flags {
            fn exchange(&self, message: &[u8]) -> Result<Answer> {
                self.1.borrow_mut().push(message.to_vec());
                Ok(Ok(vec![0, self.0, 0]))
            }
        }
        let off = Flags(0x08, RefCell::default());
        enable_link_notices(&off).unwrap();
        assert_eq!(off.1.borrow()[1][2..7], [SET_REGISTER, NOTIFICATIONS, 0, 0x09, 0]);
        let on = Flags(0x01, RefCell::default());
        enable_link_notices(&on).unwrap();
        assert_eq!(on.1.borrow().len(), 1);
    }

    #[test]
    fn unifying_uses_its_own_short_register() {
        assert_eq!(message(SET_REGISTER, UNIFYING_PAIRING, &[UNPAIR, 2]), [0x10, 0xFF, 0x80, 0xB2, 0x03, 2, 0]);
    }

    #[test]
    fn answers_are_matched_to_their_question() {
        let ask = message(GET_LONG_REGISTER, PAIRING_INFORMATION, &[0x51]);
        assert_eq!(read_answer(&ask, &[0x11, 0xFF, 0x83, 0xB5, 0x52, 1, 2, 3]), None);
        assert_eq!(read_answer(&ask, &[0x10, 0xFF, 0x8F, 0x83, 0xB5, 0x03, 0]), Some(Err(0x03)));
        assert!(read_answer(&ask, &[0x11, 0xFF, 0x83, 0xB5, 0x51, 1, 2, 3]).is_some_and(|a| a.is_ok()));
    }

    /// Reads, and never writes, what the receivers list for the devices connected now.
    #[test]
    #[ignore]
    fn connected_devices_are_listed_by_their_receivers() {
        let mut api = crate::hid::api().unwrap();
        crate::hid::refresh(&mut api).unwrap();
        for info in crate::hidpp::device::hidpp_nodes(&api) {
            crate::hidpp::device::open_node(&api, &info, &[], &Default::default(), |client| {
                let Some(receiver) = client.receiver else { return };
                let model = paired_model(&client, receiver, client.dev_idx).unwrap();
                let entry = 0x50 + client.dev_idx;
                let raw = client.exchange(&message(GET_LONG_REGISTER, PAIRING_INFORMATION, &[entry]));
                println!(
                    "{} slot {}: model {model:04x?}, ids {:04x?}, unit {}, raw {raw:02x?}",
                    client.name, client.dev_idx, client.product_ids, client.unit_id
                );
                assert!(model.is_some_and(|m| client.product_ids.contains(&m)));
            });
        }
    }
}
