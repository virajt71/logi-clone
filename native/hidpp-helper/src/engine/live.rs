use super::*;
use evdev::uinput::{VirtualDevice, VirtualDeviceBuilder};
use evdev::{AttributeSet, Device, EventType, InputEvent, RelativeAxisType as Rel};
use std::os::fd::AsRawFd;
use std::sync::mpsc::{channel, Receiver};
use std::thread::sleep;

struct Rig {
    mouse: VirtualDevice,
    engine: Engine,
    rx: Receiver<Message>,
    seen: Device,
    ring: bool,
}

fn node(device: &mut VirtualDevice) -> std::path::PathBuf {
    sleep(Duration::from_millis(300));
    device.enumerate_dev_nodes_blocking().unwrap().next().unwrap().unwrap()
}

impl Rig {
    fn new(json: &str) -> Rig {
        let keys: AttributeSet<Key> = (Key::BTN_LEFT.0..=Key::BTN_TASK.0).map(Key).collect();
        let axes: AttributeSet<Rel> =
            [Rel::REL_X, Rel::REL_Y, Rel::REL_WHEEL, Rel::REL_HWHEEL, Rel::REL_WHEEL_HI_RES, Rel::REL_HWHEEL_HI_RES]
                .into_iter()
                .collect();
        let builder = VirtualDeviceBuilder::new().unwrap().name("logi-clone test mouse");
        let mut mouse = builder.with_keys(&keys).unwrap().with_relative_axes(&axes).unwrap().build().unwrap();
        let (tx, rx) = channel();
        let mut engine = Engine::new(tx.clone()).unwrap();
        let out = inject::create().unwrap();
        let mut seen = Device::open(node(&mut out.lock().unwrap())).unwrap();
        seen.grab().unwrap();
        let flags = nix::fcntl::OFlag::O_NONBLOCK;
        nix::fcntl::fcntl(seen.as_raw_fd(), nix::fcntl::FcntlArg::F_SETFL(flags)).unwrap();
        engine.output = Some(out.clone());
        engine.configure(serde_json::from_str(json).unwrap());
        let path = node(&mut mouse).to_string_lossy().into_owned();
        engine.hooks.push(Hook::start(path, engine.rules.clone(), out, tx).unwrap());
        Rig { mouse, engine, rx, seen, ring: false }
    }

    /// Sends one report from the mouse and returns what came out, as (code, value) of keys and motion.
    fn send(&mut self, events: &[InputEvent]) -> Vec<(u16, i32)> {
        self.mouse.emit(events).unwrap();
        sleep(Duration::from_millis(60));
        while let Ok(Message::Hook(event)) = self.rx.try_recv() {
            self.ring |= self.engine.on_hook(event);
        }
        sleep(Duration::from_millis(60));
        self.engine.flush_due_releases();
        let mut out = Vec::new();
        while let Ok(batch) = self.seen.fetch_events() {
            out.extend(batch.filter(|e| e.event_type() != EventType::SYNCHRONIZATION).map(|e| (e.code(), e.value())));
        }
        out
    }

    fn button(&mut self, key: Key, down: bool) -> Vec<(u16, i32)> {
        self.send(&[InputEvent::new(EventType::KEY, key.0, down as i32)])
    }

    fn click(&mut self, key: Key) -> Vec<(u16, i32)> {
        let mut out = self.button(key, true);
        out.extend(self.button(key, false));
        out
    }

    fn rel(&mut self, axis: Rel, value: i32) -> Vec<(u16, i32)> {
        self.send(&[InputEvent::new(EventType::RELATIVE, axis.0, value)])
    }
}

fn tap(keys: &[Key]) -> Vec<(u16, i32)> {
    keys.iter().map(|k| (k.0, 1)).chain(keys.iter().rev().map(|k| (k.0, 0))).collect()
}

const GESTURES: &str =
    r#"{"gestures":{"left":"copy","right":"paste","up":"volume_up","down":"volume_down","click":"undo"}}"#;

#[test]
#[ignore]
fn unmapped_input_passes_through() {
    let mut rig = Rig::new(r#"{"mouse":{"buttons":{"back":{"action":"copy"}}}}"#);
    assert_eq!(rig.click(Key::BTN_LEFT), [(Key::BTN_LEFT.0, 1), (Key::BTN_LEFT.0, 0)]);
    assert_eq!(rig.click(Key::BTN_EXTRA), [(Key::BTN_EXTRA.0, 1), (Key::BTN_EXTRA.0, 0)]);
    let diagonal = [InputEvent::new(EventType::RELATIVE, 0, 5), InputEvent::new(EventType::RELATIVE, 1, -3)];
    assert_eq!(rig.send(&diagonal), [(0, 5), (1, -3)]);
    assert_eq!(rig.rel(Rel::REL_WHEEL, 1), [(Rel::REL_WHEEL.0, 1)]);
    assert_eq!(rig.rel(Rel::REL_HWHEEL, 1), [(Rel::REL_HWHEEL.0, 1)]);
}

#[test]
#[ignore]
fn buttons_send_their_actions() {
    let mut rig = Rig::new(
        r#"{"mouse":{"buttons":{"back":{"action":"copy"},"forward":{"action":"custom:ctrl+shift+t"},"middle":{"action":"mouse_back_click"}}}}"#,
    );
    assert_eq!(rig.click(Key::BTN_SIDE), tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]));
    assert_eq!(rig.click(Key::BTN_EXTRA), tap(&[Key::KEY_LEFTCTRL, Key::KEY_LEFTSHIFT, Key::KEY_T]));
    // A mouse-button action stays down as long as the button does.
    assert_eq!(rig.button(Key::BTN_MIDDLE, true), [(Key::BTN_SIDE.0, 1)]);
    assert_eq!(rig.button(Key::BTN_MIDDLE, false), [(Key::BTN_SIDE.0, 0)]);
}

#[test]
#[ignore]
fn gestures_hold_the_cursor_and_pick_a_direction() {
    let mut rig = Rig::new(&format!(r#"{{"mouse":{{"buttons":{{"back":{GESTURES}}}}}}}"#));
    let cases: [(Rel, i32, Key); 4] = [
        (Rel::REL_X, -80, Key::KEY_C),
        (Rel::REL_X, 80, Key::KEY_V),
        (Rel::REL_Y, -80, Key::KEY_VOLUMEUP),
        (Rel::REL_Y, 80, Key::KEY_VOLUMEDOWN),
    ];
    for (axis, value, key) in cases {
        assert_eq!(rig.button(Key::BTN_SIDE, true), []);
        let moved = rig.rel(axis, value);
        assert!(moved.contains(&(key.0, 1)), "{key:?} missing from {moved:?}");
        assert!(!moved.iter().any(|&(c, v)| c == axis.0 && v == value), "the cursor moved");
        assert_eq!(rig.button(Key::BTN_SIDE, false), [], "no click after a gesture");
    }
    assert_eq!(rig.click(Key::BTN_SIDE), tap(&[Key::KEY_LEFTCTRL, Key::KEY_Z]));
    assert_eq!(rig.rel(Rel::REL_X, 7), [(Rel::REL_X.0, 7)], "the cursor is free again");
}

#[test]
#[ignore]
fn the_thumb_wheel_and_scroll_direction() {
    let mut rig =
        Rig::new(r#"{"mouse":{"invertScroll":true,"thumbwheel":{"right":"volume_up","left":"volume_down"}}}"#);
    assert_eq!(rig.rel(Rel::REL_WHEEL, 1), [(Rel::REL_WHEEL.0, -1)]);
    assert_eq!(rig.rel(Rel::REL_WHEEL_HI_RES, 120), [(Rel::REL_WHEEL_HI_RES.0, -120)]);
    assert_eq!(rig.rel(Rel::REL_HWHEEL, 1), tap(&[Key::KEY_VOLUMEUP]));
    assert_eq!(rig.rel(Rel::REL_HWHEEL, -1), tap(&[Key::KEY_VOLUMEDOWN]));
}

#[test]
#[ignore]
fn the_ring_is_asked_for_and_nothing_is_typed() {
    let mut rig = Rig::new(r#"{"mouse":{"buttons":{"forward":{"action":"actions_ring_open"}}}}"#);
    assert_eq!(rig.click(Key::BTN_EXTRA), []);
    assert!(rig.ring);
}

#[test]
#[ignore]
fn each_button_asks_for_its_own_ring() {
    let ring = r#"{"action":"actions_ring_open"}"#;
    let mut rig = Rig::new(&format!(r#"{{"mouse":{{"buttons":{{"forward":{ring},"back":{ring},"middle":{ring}}}}}}}"#));
    for (button, name) in
        [(Key::BTN_EXTRA, "forward"), (Key::BTN_SIDE, "back"), (Key::BTN_MIDDLE, "middle"), (Key::BTN_EXTRA, "forward")]
    {
        assert_eq!(rig.click(button), []);
        assert_eq!(rig.engine.ring_from.take(), Some(name));
    }
    // Keys that reach us over HID++ say who they are the same way.
    rig.engine.configure(
        serde_json::from_str(r#"{"keyboard":{"keys":{"f9":"actions_ring_open","top1":"actions_ring_open"}}}"#).unwrap(),
    );
    for key in ["f9", "top1"] {
        assert!(rig.engine.press(key, true));
        rig.engine.press(key, false);
        assert_eq!(rig.engine.ring_from.take(), Some(key));
    }
}

#[test]
#[ignore]
fn a_second_tap_is_not_swallowed_by_the_first() {
    let mut rig = Rig::new("{}");
    rig.engine.run("copy", None);
    rig.engine.run("copy", None);
    let copy = tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]);
    assert_eq!(rig.send(&[]), [copy.clone(), copy].concat());
}

#[test]
#[ignore]
fn switching_profile_while_a_button_is_down_leaves_nothing_stuck() {
    let mut rig = Rig::new(r#"{"mouse":{"buttons":{"middle":{"action":"mouse_back_click"}}}}"#);
    assert_eq!(rig.button(Key::BTN_MIDDLE, true), [(Key::BTN_SIDE.0, 1)]);
    rig.engine.configure(Config::default());
    assert_eq!(rig.send(&[]), [(Key::BTN_SIDE.0, 0)]);
    assert_eq!(rig.button(Key::BTN_MIDDLE, false), []);
    // And a button held when the grab is given up is released on the way out.
    assert_eq!(rig.button(Key::BTN_LEFT, true), [(Key::BTN_LEFT.0, 1)]);
    rig.engine.hooks.clear();
    let released: Vec<_> = rig.seen.fetch_events().unwrap().map(|e| (e.code(), e.value())).collect();
    assert!(released.contains(&(Key::BTN_LEFT.0, 0)), "{released:?}");
}

#[test]
#[ignore]
fn navigation_keys_are_remapped_and_typing_passes() {
    let keys: AttributeSet<Key> = [Key::KEY_A, Key::KEY_INSERT, Key::KEY_HOME, Key::KEY_CAPSLOCK].into_iter().collect();
    let builder = VirtualDeviceBuilder::new().unwrap().name("logi-clone test keyboard");
    let mut keyboard = builder.with_keys(&keys).unwrap().build().unwrap();
    let (tx, rx) = channel();
    let mut engine = Engine::new(tx.clone()).unwrap();
    let out = inject::create().unwrap();
    let mut seen = Device::open(node(&mut out.lock().unwrap())).unwrap();
    seen.grab().unwrap();
    nix::fcntl::fcntl(seen.as_raw_fd(), nix::fcntl::FcntlArg::F_SETFL(nix::fcntl::OFlag::O_NONBLOCK)).unwrap();
    engine.output = Some(out.clone());
    engine.configure(serde_json::from_str(r#"{"keyboard":{"keys":{"insert":"copy","home":"home"}}}"#).unwrap());
    let path = node(&mut keyboard).to_string_lossy().into_owned();
    engine.hooks.push(Hook::start(path, engine.key_rules.clone(), out, tx).unwrap());
    let mut press = |engine: &mut Engine, key: Key| {
        for value in [1, 0] {
            keyboard.emit(&[InputEvent::new(EventType::KEY, key.0, value)]).unwrap();
            sleep(Duration::from_millis(60));
            while let Ok(Message::Hook(event)) = rx.try_recv() {
                engine.on_hook(event);
            }
        }
        sleep(Duration::from_millis(60));
        engine.flush_due_releases();
        let mut got = Vec::new();
        while let Ok(batch) = seen.fetch_events() {
            got.extend(batch.filter(|e| e.event_type() == EventType::KEY).map(|e| (e.code(), e.value())));
        }
        got
    };
    assert_eq!(press(&mut engine, Key::KEY_A), [(Key::KEY_A.0, 1), (Key::KEY_A.0, 0)]);
    assert_eq!(press(&mut engine, Key::KEY_INSERT), tap(&[Key::KEY_LEFTCTRL, Key::KEY_C]));
    assert_eq!(press(&mut engine, Key::KEY_HOME), tap(&[Key::KEY_HOME]));
    assert_eq!(press(&mut engine, Key::KEY_CAPSLOCK), tap(&[Key::KEY_CAPSLOCK]));
}
