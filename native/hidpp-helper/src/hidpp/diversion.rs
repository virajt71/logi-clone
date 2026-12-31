use super::HidppClient;
use anyhow::{anyhow, Result};

/// The thumb ("gesture") button and the top (wheel mode) button.
pub const CID_GESTURE: u16 = 0x00C3;
pub const CID_MODE_SHIFT: u16 = 0x00C4;

impl HidppClient {
    pub(super) fn set_control_reporting(&self, cid: u16, flags: u8) -> Result<()> {
        let feat = self.reprog_idx.ok_or_else(|| anyhow!("REPROG_V4 feature missing"))?;
        let [hi, lo] = cid.to_be_bytes();
        self.request(feat, 3, &[hi, lo, flags, 0x00, 0x00], 1000)?
            .map(|_| ())
            .ok_or_else(|| anyhow!("Failed to set control reporting for 0x{cid:04X}"))
    }

    /// Diverts or releases the two buttons as asked. A button never diverted is never written to.
    pub fn set_diversion(&mut self, gesture: bool, mode_shift: bool) -> Result<()> {
        if gesture != self.gesture_diverted {
            if gesture {
                // 0x33 also asks for raw movement while held; not every mouse has it.
                if self.set_control_reporting(CID_GESTURE, 0x33).is_err() {
                    self.set_control_reporting(CID_GESTURE, 0x03)?;
                }
            } else {
                self.set_control_reporting(CID_GESTURE, 0x22)?;
            }
            self.gesture_diverted = gesture;
            self.gesture_held = false;
        }
        if mode_shift != self.mode_shift_diverted {
            self.set_control_reporting(CID_MODE_SHIFT, if mode_shift { 0x03 } else { 0x02 })?;
            self.mode_shift_diverted = mode_shift;
            self.mode_shift_held = false;
        }
        Ok(())
    }

    /// Diverts exactly these keyboard controls, releasing any others diverted before.
    pub fn set_key_diversion(&mut self, wanted: &[u16]) -> Result<()> {
        let gone: Vec<u16> = self.diverted.iter().copied().filter(|c| !wanted.contains(c)).collect();
        for cid in gone {
            self.set_control_reporting(cid, 0x02)?;
            self.diverted.retain(|&c| c != cid);
        }
        for &cid in wanted {
            if self.divertible.contains(&cid) && !self.diverted.contains(&cid) {
                self.set_control_reporting(cid, 0x03)?;
                self.diverted.push(cid);
            }
        }
        Ok(())
    }

    /// Asks the device whether it still hands us what was taken, and forgets what it no longer does, so that
    /// the next write takes it again. Other software, or a device that lost power unnoticed, can undo it.
    pub fn check_diversions(&mut self) {
        if self.gesture_diverted && self.dropped(CID_GESTURE) {
            self.gesture_diverted = false;
        }
        if self.mode_shift_diverted && self.dropped(CID_MODE_SHIFT) {
            self.mode_shift_diverted = false;
        }
        for cid in self.diverted.clone() {
            if self.dropped(cid) {
                self.diverted.retain(|&c| c != cid);
            }
        }
        // The wheels say for themselves whether they still report to us.
        if self.mouse.thumb.is_some_and(|(diverted, _)| diverted) && self.wheel_dropped(self.thumb_idx) {
            self.mouse.thumb = None;
        }
        if self.mouse.wheel_diverted && self.wheel_dropped(self.wheel_idx) {
            self.mouse.wheel_diverted = false;
        }
        for (cid, _) in self.mouse.buttons.clone() {
            if self.dropped(cid) {
                self.mouse.buttons.retain(|b| b.0 != cid);
            }
        }
    }

    /// The first byte of either wheel's mode is odd while its turns come to us.
    fn wheel_dropped(&self, feature: Option<u8>) -> bool {
        let Some(feat) = feature else { return false };
        let Ok(Some(mode)) = self.request(feat, 1, &[], 1000) else { return false };
        let gone = mode.first().is_some_and(|m| m & 0x01 == 0);
        if gone {
            log::warn!("[HID++] {} took back a wheel", self.name);
        }
        gone
    }

    /// True only when the device says so; no answer changes nothing.
    fn dropped(&self, cid: u16) -> bool {
        let Some(feat) = self.reprog_idx else { return false };
        let [hi, lo] = cid.to_be_bytes();
        let Ok(Some(now)) = self.request(feat, 2, &[hi, lo], 1000) else { return false };
        let gone = now.len() > 2 && now[..2] == [hi, lo] && now[2] & 0x01 == 0;
        if gone {
            log::warn!("[HID++] {} took back control 0x{cid:04X}", self.name);
        }
        gone
    }

    /// The device has forgotten what was diverted.
    pub fn forget_diversions(&mut self) {
        self.gesture_diverted = false;
        self.mode_shift_diverted = false;
        self.diverted.clear();
        self.mouse = Default::default();
        self.held.clear();
    }
}
