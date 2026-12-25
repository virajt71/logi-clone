use super::HidppClient;
use anyhow::{anyhow, Result};

/// The thumb ("gesture") button and the top (wheel mode) button.
pub const CID_GESTURE: u16 = 0x00C3;
pub const CID_MODE_SHIFT: u16 = 0x00C4;

impl HidppClient {
    fn set_control_reporting(&self, cid: u16, flags: u8) -> Result<()> {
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
}
