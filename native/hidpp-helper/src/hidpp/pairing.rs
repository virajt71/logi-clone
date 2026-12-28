//! Pairing a mouse or keyboard with a Bolt or Unifying receiver: finding the receivers plugged in, and the
//! HID++ 1.0 exchange that adds a device to one, following Solaar. The pairing runs on its own thread.

use super::protocol::{LONG_ID, SHORT_ID};
use super::receiver::*;
use anyhow::{anyhow, bail, Result};
use serde::Serialize;
use std::cell::RefCell;
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

const SET_SHORT: u8 = SET_REGISTER;
const GET_SHORT: u8 = 0x81;
const NOTIFICATIONS: u8 = 0x00;
/// Bit of the second flag byte: say when a device's radio link comes and goes.
const WIRELESS: u8 = 0x01;
const BOLT_DISCOVERY: u8 = 0xC0;
/// How long a receiver is told to wait for a device.
const OPEN_SECONDS: u8 = 30;

const DEVICE_CONNECTION: u8 = 0x41;
const UNIFYING_LOCK: u8 = 0x4A;
const PASSKEY: u8 = 0x4D;
const DISCOVERED: u8 = 0x4F;
const DISCOVERY_STATUS: u8 = 0x53;
const PAIRING_STATUS: u8 = 0x54;

#[derive(Serialize, PartialEq, Clone, Copy, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Bolt,
    Unifying,
}

#[derive(Serialize, PartialEq, Clone, Debug)]
pub struct Receiver {
    /// The hidraw node that takes its commands.
    pub id: String,
    pub kind: Kind,
    /// False when this user may not open it.
    pub accessible: bool,
}

#[cfg(target_os = "linux")]
fn kind_of(uevent: &str) -> Option<Kind> {
    let id = uevent.lines().find_map(|l| l.strip_prefix("HID_ID="))?;
    let mut parts = id.split(':').skip(1).map(|p| u32::from_str_radix(p, 16).ok());
    let (vendor, product) = (parts.next()??, parts.next()??);
    if vendor != u32::from(super::protocol::LOGI_VID) {
        return None;
    }
    match u16::try_from(product).ok()? {
        BOLT => Some(Kind::Bolt),
        UNIFYING | UNIFYING_OLD => Some(Kind::Unifying),
        _ => None,
    }
}

#[cfg(target_os = "linux")]
/// Whether a report descriptor has the vendor page HID++ travels on (`06 00 FF`).
fn takes_commands(descriptor: &[u8]) -> bool {
    descriptor.windows(3).any(|w| w == [0x06, 0x00, 0xFF])
}

#[cfg(windows)]
pub fn receivers() -> Vec<Receiver> {
    let Ok(api) = hidapi::HidApi::new() else { return Vec::new() };
    let mut found: Vec<Receiver> = crate::hidpp::device::hidpp_nodes(&api)
        .iter()
        .filter_map(|info| {
            let kind = match info.product_id() {
                BOLT => Kind::Bolt,
                UNIFYING | UNIFYING_OLD => Kind::Unifying,
                _ => return None,
            };
            let accessible = crate::transport::open(&api, info.path()).is_ok();
            Some(Receiver { id: info.path().to_string_lossy().into_owned(), kind, accessible })
        })
        .collect();
    found.sort_by(|a, b| a.id.cmp(&b.id));
    found
}

#[cfg(target_os = "linux")]
/// The receivers plugged in now, with or without anything paired. Reads only sysfs, and opens each node
/// just to learn whether it may.
pub fn receivers() -> Vec<Receiver> {
    let mut found: Vec<Receiver> = std::fs::read_dir("/sys/class/hidraw")
        .into_iter()
        .flatten()
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let device = entry.path().join("device");
            let kind = kind_of(&std::fs::read_to_string(device.join("uevent")).ok()?)?;
            if !takes_commands(&std::fs::read(device.join("report_descriptor")).ok()?) {
                return None;
            }
            let id = std::path::Path::new("/dev").join(entry.file_name()).to_string_lossy().into_owned();
            let open = std::fs::OpenOptions::new().read(true).write(true).open(&id);
            let accessible = !matches!(open, Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied);
            Some(Receiver { id, kind, accessible })
        })
        .collect();
    found.sort_by(|a, b| a.id.cmp(&b.id));
    found
}

#[derive(Serialize, PartialEq, Clone, Debug)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum Progress {
    Searching,
    Found {
        name: String,
    },
    Passkey {
        name: String,
        passkey: String,
        clicks: Option<Vec<&'static str>>,
    },
    Success {
        name: String,
        kind: Option<&'static str>,
    },
    Timeout,
    /// Nothing new, but a device the receiver already lists connected while it was open.
    Existing {
        name: String,
    },
    Failed {
        error: String,
    },
    Cancelled,
}

/// The raw node, apart from the device so that the exchange can be tested.
pub trait Port {
    fn write(&self, message: &[u8]) -> Result<()>;
    /// The next report, or None when none came in time. An error means the receiver has gone.
    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>>;
}

impl Port for crate::transport::Device {
    fn write(&self, message: &[u8]) -> Result<()> {
        crate::transport::Device::write(self, message)?;
        Ok(())
    }

    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>> {
        let mut buf = [0u8; 64];
        let n = self.read_timeout(&mut buf, timeout_ms)?;
        Ok((n > 0).then(|| buf[..n].to_vec()))
    }
}

/// How long each part may take, from this end; the receiver has its own limit for waiting.
#[derive(Clone, Copy)]
pub struct Limits {
    pub reply: Duration,
    pub search: Duration,
    pub confirm: Duration,
}

impl Default for Limits {
    fn default() -> Self {
        Limits { reply: Duration::from_secs(2), search: Duration::from_secs(35), confirm: Duration::from_secs(60) }
    }
}

/// Why a session ended other than by pairing.
enum End {
    Timeout,
    Cancelled,
}

struct Session<'a, P: Port> {
    port: &'a P,
    cancel: &'a AtomicBool,
    limits: Limits,
    /// Notifications that arrived while a reply was awaited.
    queue: RefCell<VecDeque<Vec<u8>>>,
}

fn is_report(raw: &[u8]) -> bool {
    raw.len() >= 7 && (raw[0] == SHORT_ID || raw[0] == LONG_ID)
}

impl<P: Port> Session<'_, P> {
    /// Reads or writes a register: its bytes, or the error code the receiver refused with.
    fn ask(&self, sub: u8, register: u8, params: &[u8]) -> Result<Answer> {
        let request = message(sub, register, params);
        self.port.write(&request)?;
        let deadline = Instant::now() + self.limits.reply;
        while Instant::now() < deadline {
            if let Some(raw) = self.port.read(100)? {
                if let Some(answer) = read_answer(&request, &raw) {
                    return Ok(answer);
                }
                if is_report(&raw) {
                    self.queue.borrow_mut().push_back(raw);
                }
            }
        }
        bail!("The receiver did not answer")
    }

    /// Reads a pairing entry, asking again when nothing comes back: a real receiver left the question
    /// unanswered just after pairing a mouse. Only for reads, which do no harm twice.
    fn entry(&self, entry: u8) -> Result<Answer> {
        for _ in 0..3 {
            match self.ask(GET_LONG_REGISTER, PAIRING_INFORMATION, &[entry]) {
                // The receiver has gone; asking again would say less about why.
                Err(e) if e.downcast_ref::<hidapi::HidError>().is_none() => {
                    log::debug!("[pairing] no answer about entry 0x{entry:02X}, asking again");
                }
                answer => return answer,
            }
        }
        self.ask(GET_LONG_REGISTER, PAIRING_INFORMATION, &[entry])
    }

    fn command(&self, sub: u8, register: u8, params: &[u8]) -> Result<()> {
        self.ask(sub, register, params)?
            .map(drop)
            .map_err(|code| anyhow!("The receiver refused (error 0x{code:02X}). It may have no free place"))
    }

    /// The next notification, or why there will be none.
    fn next(&self, deadline: Instant) -> Result<std::result::Result<Vec<u8>, End>> {
        loop {
            if self.cancel.load(Ordering::Relaxed) {
                return Ok(Err(End::Cancelled));
            }
            if let Some(raw) = self.queue.borrow_mut().pop_front() {
                return Ok(Ok(raw));
            }
            if Instant::now() >= deadline {
                return Ok(Err(End::Timeout));
            }
            if let Some(raw) = self.port.read(100)? {
                if is_report(&raw) {
                    return Ok(Ok(raw));
                }
            }
        }
    }

    /// The kind of the device in a Unifying slot, or None when the slot is empty.
    fn unifying_slot(&self, slot: u8) -> Result<Option<Option<&'static str>>> {
        Ok(self.entry(0x20 + slot - 1)?.ok().map(|info| info.get(7).and_then(|k| kind_name(k & 0x0F))))
    }

    fn unifying_name(&self, slot: u8) -> String {
        let reply = self.entry(0x40 + slot - 1).ok().and_then(|a| a.ok());
        reply
            .and_then(|r| {
                let len = usize::from(*r.get(1)?).min(r.len().saturating_sub(2));
                String::from_utf8(r[2..2 + len].to_vec()).ok()
            })
            .filter(|n| !n.is_empty())
            .unwrap_or_else(|| "Your device".into())
    }

    fn unifying(&self, say: &mut dyn FnMut(Progress)) -> Result<Progress> {
        let mut known = Vec::new();
        for slot in 1..=6 {
            if self.unifying_slot(slot)?.is_some() {
                known.push(slot);
            }
        }
        self.command(SET_SHORT, UNIFYING_PAIRING, &[0x01, 0, OPEN_SECONDS])?;
        say(Progress::Searching);
        let mut deadline = Instant::now() + self.limits.search;
        let (mut added, mut closed) = (None, false);
        let mut reconnected = None;
        let end = loop {
            let raw = match self.next(deadline)? {
                Ok(raw) => raw,
                Err(end) => break end,
            };
            match raw[2] {
                // A notice from a slot that was empty when the lock opened. Its link may not be up yet: a real
                // MX Master 3 said so first, and only then that it was.
                DEVICE_CONNECTION if (1..=6).contains(&raw[1]) && !known.contains(&raw[1]) => {
                    added = Some(raw[1]);
                    if closed {
                        break End::Timeout;
                    }
                }
                // One already paired coming into reach is not a new pairing, but worth saying.
                DEVICE_CONNECTION if known.contains(&raw[1]) && raw[4] & 0x40 == 0 => reconnected = Some(raw[1]),
                UNIFYING_LOCK if raw[1] == RECEIVER => {
                    if raw[4] > 0x01 {
                        bail!(match raw[4] {
                            0x02 => "This device is not supported by the receiver",
                            0x03 => "The receiver has no free place for another device",
                            0x06 => "The device stopped part way through pairing",
                            _ => "The receiver reported a pairing error",
                        });
                    }
                    if raw[3] & 0x01 == 0 && !closed {
                        closed = true;
                        if added.is_some() || raw[4] == 0x01 {
                            break End::Timeout;
                        }
                        // The new device's own notice may follow the lock closing.
                        deadline = Instant::now() + self.limits.reply;
                    }
                }
                _ => {}
            }
        };
        if !closed {
            let _ = self.command(SET_SHORT, UNIFYING_PAIRING, &[0x02, 0, 0]);
        }
        if let Some(slot) = added {
            // The notice says a device spoke up; only the receiver's own entry says it is paired.
            let Some(kind) = self.unifying_slot(slot)? else {
                bail!("The receiver did not keep the pairing. Switch the device off and try again");
            };
            return Ok(Progress::Success { name: self.unifying_name(slot), kind });
        }
        Ok(match end {
            End::Cancelled => Progress::Cancelled,
            End::Timeout => match reconnected {
                Some(slot) => Progress::Existing { name: self.unifying_name(slot) },
                None => Progress::Timeout,
            },
        })
    }

    fn bolt(&self, say: &mut dyn FnMut(Progress)) -> Result<Progress> {
        self.command(SET_SHORT, BOLT_DISCOVERY, &[OPEN_SECONDS, 0x01])?;
        say(Progress::Searching);
        let found = self.discover();
        // Pairing ends discovery by itself; anything else has to.
        if !matches!(found, Ok(Ok(_))) {
            let _ = self.command(SET_SHORT, BOLT_DISCOVERY, &[OPEN_SECONDS, 0x02]);
        }
        let found = match found? {
            Ok(found) => found,
            Err(End::Cancelled) => return Ok(Progress::Cancelled),
            Err(End::Timeout) => return Ok(Progress::Timeout),
        };
        say(Progress::Found { name: found.name.clone() });
        let entropy = if found.kind == 1 { 20 } else { 10 };
        let pair = |action: u8| {
            let mut params = vec![action, 0];
            params.extend_from_slice(&found.address);
            params.extend_from_slice(&[found.authentication, entropy]);
            self.command(SET_LONG_REGISTER, BOLT_PAIRING, &params)
        };
        pair(0x01)?;
        let outcome = self.confirm(&found, say);
        if !matches!(outcome, Ok(Progress::Success { .. })) {
            let _ = pair(0x02);
        }
        outcome
    }

    /// Waits for a device to step forward with an address, a way to authenticate and a name.
    fn discover(&self) -> Result<std::result::Result<Found, End>> {
        let deadline = Instant::now() + self.limits.search;
        let mut found = Found::default();
        let (mut counter, mut described) = (None, false);
        loop {
            let raw = match self.next(deadline)? {
                Ok(raw) => raw,
                Err(end) => return Ok(Err(end)),
            };
            if raw[1] != RECEIVER {
                continue;
            }
            if raw[2] == DISCOVERY_STATUS && raw[4] != 0 {
                if raw[4] == 0x01 {
                    return Ok(Err(End::Timeout));
                }
                bail!("The receiver could not search for devices");
            }
            if raw[2] != DISCOVERED || raw.len() < 20 {
                continue;
            }
            // Keep to the first device that speaks up.
            let this = u16::from_le_bytes([raw[3], raw[4]]);
            if *counter.get_or_insert(this) != this {
                continue;
            }
            match raw[5] {
                0 => {
                    found.kind = raw[7] & 0x0F;
                    found.address.copy_from_slice(&raw[10..16]);
                    found.authentication = raw[18];
                    described = true;
                }
                1 => {
                    let len = usize::from(raw[6]).min(raw.len() - 7);
                    found.name = String::from_utf8_lossy(&raw[7..7 + len]).into_owned();
                }
                _ => {}
            }
            if described && !found.name.is_empty() {
                return Ok(Ok(found));
            }
        }
    }

    /// Shows the passkey and waits for the receiver to say how it went.
    fn confirm(&self, found: &Found, say: &mut dyn FnMut(Progress)) -> Result<Progress> {
        let deadline = Instant::now() + self.limits.confirm;
        loop {
            let raw = match self.next(deadline)? {
                Ok(raw) => raw,
                Err(End::Cancelled) => return Ok(Progress::Cancelled),
                Err(End::Timeout) => return Ok(Progress::Timeout),
            };
            if raw[1] != RECEIVER {
                continue;
            }
            if raw[2] == PASSKEY && raw.len() >= 10 {
                let passkey = String::from_utf8_lossy(&raw[4..10]).into_owned();
                // A keyboard types it; a mouse clicks it out, one button for each bit.
                let clicks = (found.authentication & 0x01 == 0).then(|| clicks(&passkey));
                say(Progress::Passkey { name: found.name.clone(), passkey, clicks });
            } else if raw[2] == PAIRING_STATUS {
                match (raw[3], raw[4]) {
                    (_, 0x01) => return Ok(Progress::Timeout),
                    (_, error) if error != 0 => bail!("The device did not accept the pairing. Check the passkey"),
                    (0x02, _) => {
                        let kind = kind_name(found.kind);
                        return Ok(Progress::Success { name: found.name.clone(), kind });
                    }
                    _ => {}
                }
            }
        }
    }

    fn run(&self, receiver: Kind, say: &mut dyn FnMut(Progress)) -> Result<Progress> {
        // Without these notices the receiver says nothing about a new device. Put back as found.
        let flags =
            self.ask(GET_SHORT, NOTIFICATIONS, &[])?.map_err(|c| anyhow!("The receiver refused (0x{c:02X})"))?;
        let [a, b, c] = [0, 1, 2].map(|i| flags.get(i).copied().unwrap_or(0));
        let added = b & WIRELESS == 0;
        if added {
            self.command(SET_SHORT, NOTIFICATIONS, &[a, b | WIRELESS, c])?;
        }
        let outcome = match receiver {
            Kind::Bolt => self.bolt(say),
            Kind::Unifying => self.unifying(say),
        };
        if added {
            let _ = self.command(SET_SHORT, NOTIFICATIONS, &[a, b, c]);
        }
        outcome
    }
}

#[derive(Default)]
struct Found {
    kind: u8,
    address: [u8; 6],
    authentication: u8,
    name: String,
}

fn kind_name(kind: u8) -> Option<&'static str> {
    match kind {
        1 => Some("keyboard"),
        2 => Some("mouse"),
        _ => None,
    }
}

/// The ten clicks that spell a mouse's passkey.
fn clicks(passkey: &str) -> Vec<&'static str> {
    let value: u32 = passkey.trim().parse().unwrap_or(0);
    (0..10).rev().map(|bit| if value >> bit & 1 == 1 { "right" } else { "left" }).collect()
}

/// Runs one pairing to its end, reporting each step; the last report is the outcome.
pub fn pair(
    port: &impl Port,
    receiver: Kind,
    cancel: &AtomicBool,
    limits: Limits,
    say: &mut dyn FnMut(Progress),
) -> Progress {
    let session = Session { port, cancel, limits, queue: RefCell::default() };
    let outcome = session.run(receiver, say).unwrap_or_else(|e| {
        let gone = e.downcast_ref::<hidapi::HidError>().is_some();
        let error = if gone { "The receiver was unplugged or stopped responding".into() } else { e.to_string() };
        Progress::Failed { error }
    });
    say(outcome.clone());
    outcome
}

#[cfg(test)]
#[path = "pairing_tests.rs"]
mod tests;
