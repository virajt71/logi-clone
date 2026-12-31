//! Takes over a Logitech mouse's input device, passing everything through except what has been remapped.
//! The kernel drops the grab by itself if this process dies.

use crate::inject::{self, Output};
pub use crate::rules::{HookEvent, Rules};
use crate::scroll::{Scaler, NOTCH};
use anyhow::{Context, Result};
use evdev::{Device, EventType, InputEvent, Key, LedType, PropType, RelativeAxisType};
use nix::fcntl::{fcntl, FcntlArg, OFlag};
use nix::poll::{poll, PollFd, PollFlags, PollTimeout};
use std::collections::HashSet;
use std::os::fd::{AsFd, AsRawFd, BorrowedFd};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::Sender;
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Instant;

/// The filtering itself, kept apart from the device so it can be tested.
#[derive(Default)]
pub struct Filter {
    held_taken: HashSet<u16>,
    held_passed: HashSet<u16>,
    scaler: Scaler,
    /// The device counts its wheel in fine steps, so whole notches are made from those.
    fine_wheel: bool,
}

impl Filter {
    /// What to send in place of a turn of the main wheel, or None where this event is not one to change.
    pub fn scrolled(&mut self, rules: &Rules, event: &InputEvent, now: Instant) -> Option<Vec<InputEvent>> {
        let settings = rules.scroll?;
        if event.event_type() != EventType::RELATIVE {
            return None;
        }
        let units = match RelativeAxisType(event.code()) {
            RelativeAxisType::REL_WHEEL_HI_RES => event.value(),
            // Its notches are rebuilt from the fine steps.
            RelativeAxisType::REL_WHEEL if self.fine_wheel => return Some(Vec::new()),
            RelativeAxisType::REL_WHEEL => event.value() * NOTCH,
            _ => return None,
        };
        let out = self.scaler.feed(if rules.invert_wheel { -units } else { units }, now, settings);
        let turn =
            |axis: RelativeAxisType, value| (value != 0).then(|| InputEvent::new(EventType::RELATIVE, axis.0, value));
        Some(
            [turn(RelativeAxisType::REL_WHEEL_HI_RES, out.fine), turn(RelativeAxisType::REL_WHEEL, out.notches)]
                .into_iter()
                .flatten()
                .collect(),
        )
    }

    /// Returns the event to pass on, if any.
    pub fn apply(&mut self, rules: &Rules, event: InputEvent, send: &mut impl FnMut(HookEvent)) -> Option<InputEvent> {
        let (kind, code, value) = (event.event_type(), event.code(), event.value());
        if kind == EventType::KEY {
            // A release follows its press, even if the rules changed while the button was down.
            let taken = self.held_taken.contains(&code) || (value == 1 && rules.taken.contains(&code));
            if taken {
                if value != 2 {
                    if value == 1 {
                        self.held_taken.insert(code)
                    } else {
                        self.held_taken.remove(&code)
                    };
                    send(HookEvent::Button { key: code, down: value == 1 });
                }
                return None;
            }
            if value == 0 {
                self.held_passed.remove(&code)
            } else {
                self.held_passed.insert(code)
            };
            return Some(event);
        }
        if kind != EventType::RELATIVE {
            return Some(event);
        }
        let axis = RelativeAxisType(code);
        let wheel = axis == RelativeAxisType::REL_WHEEL || axis == RelativeAxisType::REL_WHEEL_HI_RES;
        let thumb = axis == RelativeAxisType::REL_HWHEEL || axis == RelativeAxisType::REL_HWHEEL_HI_RES;
        if (axis == RelativeAxisType::REL_X || axis == RelativeAxisType::REL_Y)
            && self.held_taken.iter().any(|k| rules.gestures.contains(k))
        {
            let (dx, dy) = if axis == RelativeAxisType::REL_X { (value, 0) } else { (0, value) };
            send(HookEvent::Motion { dx, dy });
            return None;
        }
        if thumb && rules.take_thumb {
            // Count the low resolution notches only; the high resolution ones repeat the same turn.
            if axis == RelativeAxisType::REL_HWHEEL {
                send(HookEvent::Thumb(if rules.invert_thumb { -value } else { value }));
            }
            return None;
        }
        if (wheel && rules.invert_wheel) || (thumb && rules.invert_thumb) {
            return Some(InputEvent::new(kind, code, -value));
        }
        Some(event)
    }

    /// Releases for buttons still down on the virtual device, and taken buttons that need synthetic up events.
    fn releases(&self) -> (Vec<InputEvent>, Vec<u16>) {
        (
            self.held_passed.iter().map(|&code| InputEvent::new(EventType::KEY, code, 0)).collect(),
            self.held_taken.iter().copied().collect(),
        )
    }
}

pub struct Hook {
    pub path: String,
    running: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

/// What tells one set of input nodes from another: each name, when it was made or had its permissions
/// changed, and its device number. Cheap beside listing them, which opens every one.
pub type NodesStamp = Vec<(std::ffi::OsString, i64, i64, u64)>;

pub fn nodes_stamp() -> Option<NodesStamp> {
    stamp_of(std::path::Path::new("/dev/input"))
}

fn stamp_of(dir: &std::path::Path) -> Option<NodesStamp> {
    use std::os::unix::fs::MetadataExt;
    let mut nodes: NodesStamp = std::fs::read_dir(dir)
        .ok()?
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let node = entry.metadata().ok()?;
            Some((entry.file_name(), node.ctime(), node.ctime_nsec(), node.rdev()))
        })
        .collect();
    nodes.sort();
    Some(nodes)
}

/// Event nodes of Logitech keyboards whose product id is one of `products`.
pub fn keyboards(products: &HashSet<u16>) -> Vec<String> {
    evdev::enumerate()
        .filter(|(_, d)| d.input_id().vendor() == crate::hidpp::protocol::LOGI_VID)
        .filter(|(_, d)| products.contains(&d.input_id().product()) && is_keyboard(d))
        .map(|(path, _)| path.to_string_lossy().into_owned())
        .collect()
}

/// The typing part only: a receiver's mouse, media and power nodes are left alone.
fn is_keyboard(dev: &Device) -> bool {
    let types = dev.supported_keys().is_some_and(|k| k.contains(Key::KEY_A) && k.contains(Key::KEY_INSERT));
    types && dev.supported_relative_axes().is_none() && dev.name() != Some(inject::NAME)
}

/// Event nodes of Logitech mice whose product id is one of `products`.
pub fn mice(products: &HashSet<u16>) -> Vec<String> {
    evdev::enumerate()
        .filter(|(_, d)| d.input_id().vendor() == crate::hidpp::protocol::LOGI_VID)
        .filter(|(_, d)| products.contains(&d.input_id().product()) && is_mouse(d))
        .map(|(path, _)| path.to_string_lossy().into_owned())
        .collect()
}

fn is_mouse(dev: &Device) -> bool {
    let moves = dev
        .supported_relative_axes()
        .is_some_and(|a| a.contains(RelativeAxisType::REL_X) && a.contains(RelativeAxisType::REL_Y));
    let clicks = dev.supported_keys().is_some_and(|k| k.contains(Key::BTN_LEFT) && !k.contains(Key::BTN_TOUCH));
    moves && clicks && !dev.properties().contains(PropType::POINTING_STICK) && dev.name() != Some(inject::NAME)
}

impl Hook {
    /// `output` exists before the grab, so a grabbed mouse always has somewhere to go.
    pub fn start(
        path: String,
        rules: Arc<Mutex<Rules>>,
        output: Output,
        events: Sender<crate::Message>,
    ) -> Result<Hook> {
        let mut dev = Device::open(&path).with_context(|| format!("open {path}"))?;
        let flags = OFlag::from_bits_truncate(fcntl(dev.as_raw_fd(), FcntlArg::F_GETFL)?);
        fcntl(dev.as_raw_fd(), FcntlArg::F_SETFL(flags | OFlag::O_NONBLOCK))?;
        // A button or key held across the grab would never be seen to come up, and would stick.
        if (is_keyboard(&dev) || is_mouse(&dev))
            && dev.get_key_state().context("read key state")?.iter().next().is_some()
        {
            anyhow::bail!("a key or button is being held");
        }
        dev.grab().with_context(|| format!("grab {path}"))?;
        let running = Arc::new(AtomicBool::new(true));
        let flag = running.clone();
        // If spawning fails the device is dropped with the closure, which releases the grab.
        let thread = thread::Builder::new().name("mouse".into()).spawn(move || {
            run(&mut dev, &rules, &output, &events, &flag);
            flag.store(false, Ordering::Release);
            let _ = dev.ungrab();
        })?;
        Ok(Hook { path, running, thread: Some(thread) })
    }

    pub fn is_running(&self) -> bool {
        self.running.load(Ordering::Acquire)
    }
}

impl Drop for Hook {
    fn drop(&mut self) {
        self.running.store(false, Ordering::Release);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

fn run(dev: &mut Device, rules: &Mutex<Rules>, output: &Output, events: &Sender<crate::Message>, running: &AtomicBool) {
    let fine_wheel = dev.supported_relative_axes().is_some_and(|a| a.contains(RelativeAxisType::REL_WHEEL_HI_RES));
    let mut filter = Filter { fine_wheel, ..Filter::default() };
    let mut frame = Vec::new();
    // The desktop cannot light a grabbed keyboard's lock lights, so they are kept here.
    let mut lit: Option<HashSet<u16>> = is_keyboard(dev)
        .then(|| dev.get_led_state().map(|leds| leds.iter().map(|l| l.0).collect()).unwrap_or_default());
    let raw = dev.as_raw_fd();
    while running.load(Ordering::Acquire) {
        // SAFETY: `dev` owns the descriptor and outlives this borrow.
        let fd = unsafe { BorrowedFd::borrow_raw(raw) };
        let mut fds = [PollFd::new(fd.as_fd(), PollFlags::POLLIN)];
        match poll(&mut fds, PollTimeout::from(200u8)) {
            Ok(0) | Err(nix::errno::Errno::EINTR) => continue,
            Ok(_) if fds[0].revents().is_some_and(|r| r.intersects(PollFlags::POLLERR | PollFlags::POLLHUP)) => break,
            Ok(_) => {}
            Err(_) => break,
        }
        let batch: Vec<InputEvent> = match dev.fetch_events() {
            Ok(batch) => batch.collect(),
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => continue,
            Err(e) => {
                log::info!("[mouse] stopped reading: {e}");
                break;
            }
        };
        let rules = rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner).clone();
        for event in batch {
            if event.event_type() == EventType::SYNCHRONIZATION {
                // One report in, one report out, so diagonal movement stays diagonal.
                if !frame.is_empty() {
                    inject::emit(output, &frame);
                    frame.clear();
                }
                continue;
            }
            if let Some(lit) = lit.as_mut() {
                if let Some(led) = lock_light(&event) {
                    let on = lit.insert(led.0);
                    if !on {
                        lit.remove(&led.0);
                    }
                    if let Err(e) = dev.send_events(&[InputEvent::new(EventType::LED, led.0, on.into())]) {
                        log::debug!("[keyboard] lock light: {e}");
                    }
                }
            }
            if let Some(instead) = filter.scrolled(&rules, &event, Instant::now()) {
                frame.extend(instead);
                continue;
            }
            let mut send = |e| {
                let _ = events.send(crate::Message::Hook(e));
            };
            if let Some(pass) = filter.apply(&rules, event, &mut send) {
                frame.push(pass);
            }
        }
    }
    let (releases, taken_releases) = filter.releases();
    if !releases.is_empty() {
        inject::emit(output, &releases);
    }
    for key in taken_releases {
        let _ = events.send(crate::Message::Hook(HookEvent::Button { key, down: false }));
    }
}

/// The light a key press toggles.
fn lock_light(event: &InputEvent) -> Option<LedType> {
    if event.event_type() != EventType::KEY || event.value() != 1 {
        return None;
    }
    match Key(event.code()) {
        Key::KEY_CAPSLOCK => Some(LedType::LED_CAPSL),
        Key::KEY_NUMLOCK => Some(LedType::LED_NUML),
        Key::KEY_SCROLLLOCK => Some(LedType::LED_SCROLLL),
        _ => None,
    }
}

/// Whether any key is down on these keyboards, grabbed or not.
pub fn keys_held(products: &HashSet<u16>) -> bool {
    keyboards(products)
        .iter()
        .filter_map(|path| Device::open(path).ok())
        .any(|device| device.get_key_state().is_ok_and(|keys| keys.iter().next().is_some()))
}

/// Whether a mouse button is down on any of these mice, grabbed or not.
pub fn button_held(products: &HashSet<u16>) -> bool {
    mice(products).iter().filter_map(|path| Device::open(path).ok()).any(|device| {
        device.get_key_state().is_ok_and(|keys| {
            [Key::BTN_LEFT, Key::BTN_RIGHT, Key::BTN_MIDDLE].iter().any(|&button| keys.contains(button))
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::scroll::Wheel;

    #[test]
    fn a_scaled_wheel_sends_fine_steps_and_the_notches_they_make() {
        let wheel = Wheel { speed: 100, acceleration: false, smooth: true };
        let rules = Rules { scroll: Some(wheel), ..Rules::default() };
        assert!(rules.needs_grab());
        let mut filter = Filter { fine_wheel: true, ..Filter::default() };
        let rel = |axis: RelativeAxisType, v| InputEvent::new(EventType::RELATIVE, axis.0, v);
        let values =
            |out: Option<Vec<InputEvent>>| out.map(|o| o.iter().map(|e| (e.code(), e.value())).collect::<Vec<_>>());
        let fine = RelativeAxisType::REL_WHEEL_HI_RES;
        let notch = RelativeAxisType::REL_WHEEL;
        let now = Instant::now();
        // Five times a step of eight, three times over, comes to one notch.
        for _ in 0..2 {
            assert_eq!(values(filter.scrolled(&rules, &rel(fine, 8), now)), Some(vec![(fine.0, 40)]));
        }
        assert_eq!(values(filter.scrolled(&rules, &rel(fine, 8), now)), Some(vec![(fine.0, 40), (notch.0, 1)]));
        // The mouse's own notch is dropped, and movement is none of its business.
        assert_eq!(values(filter.scrolled(&rules, &rel(notch, 1), now)), Some(vec![]));
        assert_eq!(values(filter.scrolled(&rules, &rel(RelativeAxisType::REL_X, 3), now)), None);
        assert_eq!(values(filter.scrolled(&Rules::default(), &rel(fine, 8), now)), None);
    }

    fn key(k: Key, value: i32) -> InputEvent {
        InputEvent::new(EventType::KEY, k.0, value)
    }
    fn rel(a: RelativeAxisType, value: i32) -> InputEvent {
        InputEvent::new(EventType::RELATIVE, a.0, value)
    }

    #[test]
    fn the_stamp_changes_when_a_node_comes_or_goes() {
        let dir = std::env::temp_dir().join(format!("tactile-nodes-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let empty = stamp_of(&dir).unwrap();
        std::fs::write(dir.join("event0"), "").unwrap();
        let one = stamp_of(&dir).unwrap();
        assert_ne!(empty, one);
        assert_eq!(one, stamp_of(&dir).unwrap());
        std::fs::remove_dir_all(&dir).unwrap();
        assert_eq!(stamp_of(&dir), None);
    }

    #[test]
    fn passes_everything_without_rules() {
        let (mut f, rules) = (Filter::default(), Rules::default());
        assert!(!rules.needs_grab());
        assert!(f.apply(&rules, key(Key::BTN_SIDE, 1), &mut |_| panic!()).is_some());
        assert_eq!(f.apply(&rules, rel(RelativeAxisType::REL_WHEEL, 1), &mut |_| panic!()).unwrap().value(), 1);
    }

    #[test]
    fn a_taken_button_is_reported_not_passed_and_its_release_follows() {
        let mut rules =
            Rules { taken: [Key::BTN_SIDE.0].into(), gestures: [Key::BTN_SIDE.0].into(), ..Rules::default() };
        let mut f = Filter::default();
        let mut seen = 0;
        assert!(f.apply(&rules, key(Key::BTN_SIDE, 1), &mut |_| seen += 1).is_none());
        assert!(f.apply(&rules, rel(RelativeAxisType::REL_X, 9), &mut |_| seen += 1).is_none());
        rules.taken.clear();
        assert!(f.apply(&rules, key(Key::BTN_SIDE, 0), &mut |_| seen += 1).is_none());
        assert_eq!(seen, 3);
        assert!(f.apply(&rules, rel(RelativeAxisType::REL_X, 9), &mut |_| panic!()).is_some());
    }

    #[test]
    fn inverts_the_wheel_and_takes_the_thumb_wheel() {
        let rules = Rules { invert_wheel: true, take_thumb: true, ..Rules::default() };
        let mut f = Filter::default();
        assert_eq!(
            f.apply(&rules, rel(RelativeAxisType::REL_WHEEL_HI_RES, 120), &mut |_| panic!()).unwrap().value(),
            -120
        );
        let mut ticks = 0;
        for e in [rel(RelativeAxisType::REL_HWHEEL_HI_RES, 120), rel(RelativeAxisType::REL_HWHEEL, 1)] {
            assert!(f
                .apply(&rules, e, &mut |m| if let HookEvent::Thumb(n) = m {
                    ticks += n
                })
                .is_none());
        }
        assert_eq!(ticks, 1);
    }
}
