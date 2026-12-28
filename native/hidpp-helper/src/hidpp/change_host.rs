//! HID++ 0x1814 ChangeHost: which computer a device is talking to, and sending it to another.

use super::HidppClient;
use anyhow::{anyhow, bail, Result};
use serde::Serialize;
use std::time::Duration;

pub const FEAT_CHANGE_HOST: u16 = 0x1814;
/// The software id of the switch itself, apart from the status question's and the other requests'.
const SWITCH_SW: u8 = 0x06;

/// Hosts are numbered from 0; the button on the device counts them from 1.
#[derive(Serialize, PartialEq, Debug, Clone, Copy)]
pub struct Host {
    pub current: u8,
    pub count: u8,
}

/// A device with one host has nowhere to go.
pub(crate) fn parse(data: &[u8]) -> Option<Host> {
    let (&count, &current) = (data.first()?, data.get(1)?);
    (count > 1 && current < count).then_some(Host { current, count })
}

impl HidppClient {
    pub(crate) fn read_host(&self) -> Result<Option<Host>> {
        let Some(idx) = self.change_host_idx else { return Ok(None) };
        Ok(self.request(idx, 0, &[], 1000)?.and_then(|data| parse(&data)))
    }

    /// Wakes a device about to be switched. False when it cannot be reached: an idle one may be called
    /// unreachable at first, so it is asked a few times.
    pub fn reachable_for_switch(&mut self) -> bool {
        let Some(idx) = self.change_host_idx else { return false };
        for _ in 0..5 {
            if matches!(self.request_waking(idx, 0, &[]), Ok(Some(_))) {
                self.heard();
                return true;
            }
            std::thread::sleep(Duration::from_millis(200));
        }
        false
    }

    /// Sends the device to another computer. Nothing is answered when this works, as the link is already
    /// gone, so it has worked once the device stops answering here.
    pub fn change_host(&mut self, host: u8) -> Result<()> {
        let (Some(idx), Some(now)) = (self.change_host_idx, self.host) else {
            bail!("This device cannot switch computers");
        };
        if host >= now.count || host == now.current {
            bail!("The device cannot switch to channel {}", u16::from(host) + 1);
        }
        // A device that is asleep would drop the switch, and then look as if it had gone.
        if self.request_waking(idx, 0, &[])?.is_none() {
            bail!("The device is not connected");
        }
        self.tx(idx, 1, SWITCH_SW, &[host, 0, 0])?;
        for _ in 0..3 {
            std::thread::sleep(Duration::from_millis(300));
            if !matches!(self.request(idx, 0, &[], 300), Ok(Some(_))) {
                self.lost();
                return Ok(());
            }
        }
        Err(anyhow!("The device did not switch"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_device_with_somewhere_to_go_has_hosts() {
        assert_eq!(parse(&[3, 1, 0]), Some(Host { current: 1, count: 3 }));
        assert_eq!(parse(&[1, 0]), None);
        assert_eq!(parse(&[3, 3]), None);
        assert_eq!(parse(&[3]), None);
    }
}
