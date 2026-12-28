//! What a mouse can be told to do itself: hand over its middle, back and forward buttons, scroll the other
//! way, and report the thumb wheel instead of scrolling with it. Windows uses these where Linux takes the
//! mouse's input device over. All of it is forgotten by the mouse when it loses power.

use super::{HidppClient, HidppEvent};
use anyhow::{anyhow, Result};

pub const FEAT_HIRES_WHEEL: u16 = 0x2121;
pub const FEAT_THUMBWHEEL: u16 = 0x2150;

const BUTTONS: [(u16, &str); 3] = [(0x0052, "middle"), (0x0053, "back"), (0x0056, "forward")];
/// The invert bit of the scroll wheel's mode.
const INVERT: u8 = 0x04;

pub fn button_control(name: &str) -> Option<u16> {
    BUTTONS.iter().find(|(_, n)| *n == name).map(|(cid, _)| *cid)
}

fn button_name(cid: u16) -> Option<&'static str> {
    BUTTONS.iter().find(|(c, _)| *c == cid).map(|(_, n)| *n)
}

#[derive(Debug, Default)]
pub struct MouseState {
    /// Diverted buttons, and whether each also reports the movement while held.
    pub buttons: Vec<(u16, bool)>,
    pub wheel_inverted: bool,
    /// Whether the thumb wheel is diverted, and reversed. None while it is as the mouse had it.
    pub thumb: Option<(bool, bool)>,
    /// Diverted steps to one notch of ordinary scrolling.
    per_notch: i32,
    /// Whether a positive rotation is to the right.
    right_positive: bool,
    turned: i32,
}

impl MouseState {
    /// Takes in the wheel's own description of itself.
    fn describe_thumb(&mut self, info: &[u8]) {
        let word = |at: usize| info.get(at..at + 2).map(|b| i32::from(u16::from_be_bytes([b[0], b[1]])));
        let (native, diverted) = (word(0).unwrap_or(0), word(2).unwrap_or(0));
        self.per_notch = if native > 0 { (diverted / native).max(1) } else { 1 };
        self.right_positive = info.get(4).is_some_and(|d| d & 1 == 1);
    }

    /// Whole notches from a turn, positive to the right.
    fn notches(&mut self, rotation: i16) -> i32 {
        let Some((true, reversed)) = self.thumb else { return 0 };
        let way = if self.right_positive != reversed { 1 } else { -1 };
        self.turned += i32::from(rotation) * way;
        let notches = self.turned / self.per_notch.max(1);
        self.turned -= notches * self.per_notch.max(1);
        notches
    }
}

impl HidppClient {
    /// Diverts exactly these buttons, releasing any others diverted before.
    pub fn set_mouse_buttons(&mut self, wanted: &[(u16, bool)]) -> Result<()> {
        let gone: Vec<u16> =
            self.mouse.buttons.iter().map(|b| b.0).filter(|c| !wanted.iter().any(|w| w.0 == *c)).collect();
        for cid in gone {
            self.set_control_reporting(cid, 0x22)?;
            self.mouse.buttons.retain(|b| b.0 != cid);
        }
        for &(cid, movement) in wanted {
            if !self.divertible.contains(&cid) || self.mouse.buttons.contains(&(cid, movement)) {
                continue;
            }
            // Movement is turned off as well as on, as it stays with the button until it is.
            if self.set_control_reporting(cid, if movement { 0x33 } else { 0x23 }).is_err() {
                self.set_control_reporting(cid, 0x03)?;
            }
            self.mouse.buttons.retain(|b| b.0 != cid);
            self.mouse.buttons.push((cid, movement));
        }
        Ok(())
    }

    /// A wheel never inverted here is never written to.
    pub fn set_wheel_inverted(&mut self, inverted: bool) -> Result<()> {
        if inverted == self.mouse.wheel_inverted {
            return Ok(());
        }
        let idx = self.wheel_idx.ok_or_else(|| anyhow!("This mouse cannot reverse its own wheel"))?;
        let mode = self.request(idx, 1, &[], 1000)?.and_then(|r| r.first().copied());
        let mode = mode.ok_or_else(|| anyhow!("Could not read the wheel's mode"))?;
        let next = if inverted { mode | INVERT } else { mode & !INVERT };
        self.request(idx, 2, &[next], 1000)?.ok_or_else(|| anyhow!("Failed to set the wheel's direction"))?;
        self.mouse.wheel_inverted = inverted;
        Ok(())
    }

    /// `diverted` hands the turns to us; `reversed` turns them the other way. Neither leaves the wheel alone.
    pub fn set_thumb_wheel(&mut self, diverted: bool, reversed: bool) -> Result<()> {
        let wanted = (diverted || reversed).then_some((diverted, reversed));
        if wanted == self.mouse.thumb {
            return Ok(());
        }
        let idx = self.thumb_idx.ok_or_else(|| anyhow!("This mouse has no thumb wheel control"))?;
        if diverted {
            let info = self.request(idx, 0, &[], 1000)?.ok_or_else(|| anyhow!("Could not read the thumb wheel"))?;
            self.mouse.describe_thumb(&info);
        }
        let params = [u8::from(diverted), u8::from(reversed && !diverted)];
        self.request(idx, 2, &params, 1000)?.ok_or_else(|| anyhow!("Failed to set the thumb wheel"))?;
        self.mouse.thumb = wanted;
        self.mouse.turned = 0;
        Ok(())
    }

    /// Gives the buttons and wheels back to the mouse.
    pub fn release_mouse(&mut self) -> Result<()> {
        self.set_mouse_buttons(&[])?;
        self.set_wheel_inverted(false)?;
        self.set_thumb_wheel(false, false)
    }

    pub(super) fn thumb_turned(&mut self, params: &[u8]) -> Option<HidppEvent> {
        let rotation = i16::from_be_bytes([*params.first()?, *params.get(1)?]);
        Some(self.mouse.notches(rotation)).filter(|&n| n != 0).map(HidppEvent::Thumb)
    }

    /// Presses and releases of the diverted buttons, going by the list of controls held now.
    pub(super) fn mouse_button_events(&self, held: &[u16]) -> Vec<HidppEvent> {
        self.mouse
            .buttons
            .iter()
            .filter_map(|&(cid, _)| {
                let down = held.contains(&cid);
                let id = button_name(cid)?;
                (down != self.held.contains(&cid)).then_some(HidppEvent::Key { id, down })
            })
            .collect()
    }

    /// Whether a held button's movement is being reported.
    pub(super) fn gesturing_button_held(&self) -> bool {
        self.mouse.buttons.iter().any(|&(cid, movement)| movement && self.held.contains(&cid))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn thumb_wheel_steps_add_up_to_notches() {
        let mut state = MouseState { thumb: Some((true, false)), ..MouseState::default() };
        // 18 notches a turn, 120 steps diverted: six steps to a notch, positive to the right.
        state.describe_thumb(&[0, 18, 0, 120, 1]);
        assert_eq!((state.notches(4), state.notches(4), state.notches(-14)), (0, 1, -2));
        state.thumb = Some((true, true));
        state.turned = 0;
        assert_eq!(state.notches(12), -2);
    }

    #[test]
    fn a_wheel_that_is_not_diverted_reports_no_notches() {
        assert_eq!(MouseState::default().notches(50), 0);
    }
}
