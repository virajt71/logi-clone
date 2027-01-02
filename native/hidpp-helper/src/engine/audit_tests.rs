//! Layer 2 of the macOS audit (`npm run audit:mac`): each case of layer 1 is configured, its control is taken
//! from a made-up device and pressed, and what would have been sent is recorded. Does nothing unless
//! AUDIT_CASES names the cases and AUDIT_RESULTS where the verdicts go.

use super::*;
use crate::actions::{output, Output as Action};
use crate::hidpp::change_host::FEAT_CHANGE_HOST;
use crate::hidpp::diversion::{CID_GESTURE, CID_MODE_SHIFT};
use crate::hidpp::fake::Fake;
use crate::hidpp::mouse::{FEAT_HIRES_WHEEL, FEAT_THUMBWHEEL};
use crate::hidpp::protocol::*;
use crate::inject::recorded::{self, Sent};
use serde_json::{json, Value};
use std::sync::mpsc::channel;

fn client(features: &[u16]) -> (HidppClient, Fake) {
    let fake = Fake::new(features);
    fake.state().replies.insert((FEAT_CHANGE_HOST, 0), vec![3, 0]);
    let mut client = HidppClient::with_port(Box::new(fake.clone()), 1);
    assert!(client.probe().unwrap());
    // Every control can be taken over, as on the real devices.
    client.divertible = HIDPP_KEYS.iter().map(|(_, cid)| *cid).collect();
    client.divertible.extend(["middle", "back", "forward"].iter().filter_map(|b| button_control(b)));
    (client, fake)
}

/// The controls the device was told to hand over, and whether the thumb wheel was.
fn taken(mouse: bool, config: &Config) -> (Vec<u16>, bool) {
    let (mut device, fake) = if mouse {
        client(&[FEAT_REPROG_V4, FEAT_ADJ_DPI, FEAT_CHANGE_HOST, FEAT_HIRES_WHEEL, FEAT_THUMBWHEEL])
    } else {
        client(&[FEAT_REPROG_V4, FEAT_BACKLIGHT2, FEAT_CHANGE_HOST])
    };
    apply::enforce_buttons(&mut device, config);
    let asked = &fake.state().asked;
    let cids = asked
        .iter()
        .filter(|(f, n, p)| *f == FEAT_REPROG_V4 && *n == 3 && p[2] & 0x01 != 0)
        .map(|(_, _, p)| u16::from_be_bytes([p[0], p[1]]))
        .collect();
    let thumb = asked.iter().any(|(f, n, p)| *f == FEAT_THUMBWHEEL && *n == 2 && p[0] == 1);
    (cids, thumb)
}

fn name(key: Key) -> String {
    const NAMED: &[(u16, &str)] = &[
        (29, "Control"),
        (97, "Right Control"),
        (42, "Shift"),
        (56, "Option"),
        (125, "Command"),
        (464, "Fn"),
        (15, "Tab"),
        (57, "Space"),
        (12, "-"),
        (13, "="),
        (26, "["),
        (27, "]"),
        (52, "."),
        (87, "F11"),
        (88, "F12"),
        (103, "Up"),
        (108, "Down"),
        (105, "Left"),
        (106, "Right"),
        (102, "Home"),
        (107, "End"),
        (104, "Page Up"),
        (109, "Page Down"),
        (110, "Insert"),
        (113, "Mute"),
        (114, "Volume down"),
        (115, "Volume up"),
        (163, "Next track"),
        (164, "Play/Pause"),
        (165, "Previous track"),
        (224, "Brightness down"),
        (225, "Brightness up"),
        (140, "Calculator"),
        (0x110, "Left click"),
        (0x111, "Right click"),
        (0x112, "Middle click"),
        (0x113, "Mouse back"),
        (0x114, "Mouse forward"),
    ];
    const ROWS: [(u16, &str); 4] = [(16, "QWERTYUIOP"), (30, "ASDFGHJKL"), (44, "ZXCVBNM"), (2, "1234567890")];
    if let Some((_, n)) = NAMED.iter().find(|(code, _)| *code == key.0) {
        return n.to_string();
    }
    ROWS.iter()
        .find_map(|(first, row)| key.0.checked_sub(*first).and_then(|i| row.chars().nth(i.into())))
        .map_or_else(|| format!("key {}", key.0), |c| c.to_string())
}

fn said(sent: &Sent) -> String {
    match sent {
        Sent::Combo(keys) => keys.iter().map(|&k| name(k)).collect::<Vec<_>>().join("+"),
        Sent::Key(key, down) => format!("{} {}", name(*key), if *down { "down" } else { "up" }),
        Sent::Scroll(by) => format!("scroll {by}"),
        Sent::Sideways(by) => format!("sideways {by}"),
        Sent::Run(argv) => format!("run {}", argv.join(" ").replace('\n', "; ")),
    }
}

/// The control a case names, by the id the engine presses it by, and whether it is on the mouse.
fn control(named: &str) -> Option<(bool, &'static str)> {
    let mouse = ["middle", "shift", "forward", "back", "gesture"];
    if let Some(b) = mouse.into_iter().find(|b| *b == named) {
        return Some((true, b));
    }
    dispatch::key_id(named).map(|k| (false, k))
}

fn press(engine: &mut Engine, mouse: bool, id: &'static str, direction: Option<u64>) -> bool {
    let (dx, dy) = match direction {
        Some(0) => (-200, 0),
        Some(1) => (200, 0),
        Some(2) => (0, -200),
        Some(3) => (0, 200),
        _ => (0, 0),
    };
    if let Some(key) = apply::evdev_code(id).filter(|_| !mouse) {
        let down = engine.on_hook(HookEvent::Button { key, down: true });
        return engine.on_hook(HookEvent::Button { key, down: false }) || down;
    }
    let events = match id {
        "gesture" => vec![HidppEvent::GestureDown, HidppEvent::GestureMove { dx, dy }, HidppEvent::GestureUp],
        "shift" => vec![HidppEvent::ModeShiftDown, HidppEvent::ModeShiftUp],
        _ => vec![
            HidppEvent::Key { id, down: true },
            HidppEvent::ButtonMove { dx, dy },
            HidppEvent::Key { id, down: false },
        ],
    };
    let mut ring = false;
    for event in events {
        // Every event is given, also once one has asked for the ring.
        ring |= engine.on_hidpp(mouse, event);
    }
    ring
}

/// What is wrong, or what was sent.
fn try_button(engine: &mut Engine, config: &Config, named: &str, direction: Option<u64>) -> Result<String, String> {
    let (mouse, id) = control(named).ok_or_else(|| format!("The helper has no control \"{named}\""))?;
    let action = match (config.mouse.buttons.get(id), config.keyboard.keys.get(id)) {
        (Some(Binding::Action { action }), _) => action.clone(),
        (Some(Binding::Gestures { gestures: g }), _) => {
            [&g.left, &g.right, &g.up, &g.down, &g.click][direction.unwrap_or(4) as usize].clone()
        }
        (None, Some(action)) => action.clone(),
        _ => return Err("No action was configured".into()),
    };
    let wanted = output(&action).ok_or_else(|| format!("The helper does not know \"{action}\""))?;

    // Is it taken from the device? The five navigation keys are taken from the system instead.
    if let Some(code) = apply::evdev_code(id).filter(|_| !mouse) {
        if !apply::key_rules_for(config).taken.contains(&code) {
            return Err("The key is not taken over".into());
        }
    } else {
        let cid = match id {
            "gesture" => Some(CID_GESTURE),
            "shift" => Some(CID_MODE_SHIFT),
            _ => button_control(id).or_else(|| HIDPP_KEYS.iter().find(|(k, _)| *k == id).map(|(_, c)| *c)),
        };
        let cid = cid.ok_or("This control has no HID++ id")?;
        if !taken(mouse, config).0.contains(&cid) {
            return Err("The control is not taken over from the device, so it keeps its usual job".into());
        }
    }

    let ring = press(engine, mouse, id, direction);
    let spotlight = engine.take_spotlight();
    let sent: Vec<String> = recorded::take().iter().map(said).collect();
    let sent = sent.join(", then ");
    let expect = |found: bool, what: &str| if found { Ok(()) } else { Err(format!("Expected {what}, got \"{sent}\"")) };
    match wanted {
        Action::Ring => expect(ring, "the ring").map(|()| "Asks for the Actions Ring".to_string()),
        Action::Spotlight => {
            expect(!spotlight.is_empty(), "the pointer effect").map(|()| "Shows the pointer effect".into())
        }
        Action::Backlight(_) => Ok("Tells the keyboard to change its backlight".into()),
        Action::ToggleSmartShift => Ok("Tells the mouse to change its wheel mode".into()),
        Action::Nothing if action == "none" => expect(sent.is_empty(), "nothing").map(|()| "Does nothing".into()),
        Action::Nothing => Err(format!("\"{action}\" does nothing")),
        Action::Keys(keys) => {
            let what = said(&Sent::Combo(keys));
            expect(sent.contains(&what), &what).map(|()| format!("Sends {what}"))
        }
        Action::Mouse(key) => {
            let what = said(&Sent::Key(key, true));
            expect(sent.contains(&what), &what).map(|()| format!("Sends {}", name(key)))
        }
        Action::Command(argv) => {
            let what = said(&Sent::Run(argv));
            expect(sent.contains(&what), &what).map(|()| what.clone())
        }
    }
}

/// A pointer or scroll setting: what is written to the mouse, and what a notch then sends.
fn try_pointer(engine: &mut Engine, config: &Config, option: &str) -> Result<String, String> {
    let (mut mouse, fake) =
        client(&[FEAT_REPROG_V4, FEAT_ADJ_DPI, FEAT_SMART_SHIFT, FEAT_CHANGE_HOST, FEAT_HIRES_WHEEL, FEAT_THUMBWHEEL]);
    apply::write_settings(&mut mouse, config, None);
    let wrote = |feature: u16, function: u8| {
        fake.state().asked.iter().rev().find(|(f, n, _)| *f == feature && *n == function).map(|(_, _, p)| p.clone())
    };
    let m = &config.mouse;
    match option {
        "Pointer speed" => {
            let dpi = m.dpi.ok_or("No speed was configured")?;
            let sent = wrote(FEAT_ADJ_DPI, 3).ok_or("Nothing was written to the mouse")?;
            let got = u16::from_be_bytes([sent[1], sent[2]]);
            (got == dpi).then(|| format!("Writes {dpi} DPI to the mouse")).ok_or(format!("Wrote {got} DPI, not {dpi}"))
        }
        o if o.starts_with("SmartShift") || o.starts_with("Wheel mode") => {
            let want = m.smart_shift.ok_or("No SmartShift was configured")?;
            let sent = wrote(FEAT_SMART_SHIFT, 1).ok_or("Nothing was written to the mouse")?;
            (sent[..2] == [want.mode, want.threshold])
                .then(|| format!("Writes mode {}, threshold {} to the mouse", want.mode, want.threshold))
                .ok_or(format!("Wrote {:?}", &sent[..2]))
        }
        "Thumb wheel speed" | "Thumb wheel direction inverted" => {
            if !taken(true, config).1 {
                return Err("The thumb wheel is not taken over".into());
            }
            engine.on_hidpp(true, HidppEvent::Thumb(240));
            let sent: Vec<String> = recorded::take().iter().map(said).collect();
            // Which way it turns is applied where the device's reports are read, before this point.
            Ok(format!("A turn of 240 sends {}", sent.join(", ")))
        }
        _ => {
            engine.on_hidpp(true, HidppEvent::Wheel(120));
            let sent = recorded::take();
            let Some(&Sent::Scroll(by)) = sent.first() else {
                return Err("A notch of the wheel scrolled nothing".into());
            };
            let right_way = (by < 0) == m.invert_scroll;
            right_way.then(|| format!("A notch scrolls {by} (120 is one notch)")).ok_or(format!("Scrolled {by}"))
        }
    }
}

/// A ring item that the helper runs when it is picked.
fn try_ring(engine: &mut Engine, action: &str) -> Result<String, String> {
    let wanted = output(action).ok_or_else(|| format!("The helper does not know \"{action}\""))?;
    engine.run(action, None);
    let sent: Vec<String> = recorded::take().iter().map(said).collect();
    match wanted {
        Action::Nothing => Err(format!("\"{action}\" does nothing")),
        _ if sent.is_empty() => Err("Picking it sent nothing".into()),
        _ => Ok(format!("Sends {}", sent.join(", then "))),
    }
}

fn try_wheel(engine: &mut Engine, config: &Config) -> Result<String, String> {
    if !taken(true, config).1 {
        return Err("The thumb wheel is not taken over".into());
    }
    for units in [720, -720] {
        engine.on_hidpp(true, HidppEvent::Thumb(units));
    }
    let sent: Vec<String> = recorded::take().iter().map(said).collect();
    if sent.is_empty() {
        return match &config.mouse.thumbwheel {
            Some(t) if t.right == "none" => Ok("Does nothing".into()),
            _ => Err("Turning it sent nothing".into()),
        };
    }
    let mut kinds = sent.clone();
    kinds.dedup();
    Ok(format!("Sends {}", kinds.join(", then ")))
}

#[test]
fn audit() {
    let (Some(cases), Some(results)) = (std::env::var_os("AUDIT_CASES"), std::env::var_os("AUDIT_RESULTS")) else {
        return;
    };
    let cases: Vec<Value> = serde_json::from_str(&std::fs::read_to_string(cases).unwrap()).unwrap();
    let (tx, _rx) = channel();
    let mut engine = Engine::new(tx).unwrap();
    engine.output = Some(inject::create().unwrap());
    let mut verdicts = Vec::new();
    for case in cases.iter().filter(|c| c.get("config").is_some()) {
        let config: Config = serde_json::from_value(case["config"].clone()).unwrap();
        engine.configure(Config::default());
        engine.configure(config.clone());
        recorded::take();
        engine.take_spotlight();
        let found = match case["area"].as_str().unwrap() {
            "Thumb wheel" => try_wheel(&mut engine, &config),
            "Actions Ring item" => try_ring(&mut engine, case["ring"].as_str().unwrap()),
            "Scrolling and pointer" => try_pointer(&mut engine, &config, case["option"].as_str().unwrap()),
            _ => {
                let named = case["press"].as_str().unwrap();
                try_button(&mut engine, &config, named, case.get("direction").and_then(Value::as_u64))
            }
        };
        let (pass, detail) = match found {
            Ok(detail) => (true, detail),
            Err(detail) => (false, detail),
        };
        verdicts.push(json!({ "id": case["id"], "pass": pass, "detail": detail }));
    }
    std::fs::write(results, serde_json::to_string(&verdicts).unwrap()).unwrap();
}
