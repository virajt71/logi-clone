use super::apply;
use super::*;
use crate::hidpp::change_host::FEAT_CHANGE_HOST;
use crate::hidpp::fake::Fake;
use crate::hidpp::protocol::*;
use std::sync::mpsc::{channel, Receiver};

fn engine() -> (Engine, Receiver<Message>) {
    let (tx, rx) = channel();
    (Engine::new(tx).unwrap(), rx)
}

fn device(unit: &str, features: &[u16]) -> (HidppClient, Fake) {
    let fake = Fake::new(features);
    fake.state().replies.insert((FEAT_CHANGE_HOST, 0), vec![3, 0]);
    let mut client = HidppClient::with_port(Box::new(fake.clone()), 1);
    assert!(client.probe().unwrap());
    client.unit_id = unit.into();
    (client, fake)
}

fn mouse(unit: &str) -> (HidppClient, Fake) {
    device(unit, &[FEAT_REPROG_V4, FEAT_ADJ_DPI, FEAT_CHANGE_HOST])
}

fn keyboard(unit: &str) -> (HidppClient, Fake) {
    let (client, fake) = device(unit, &[FEAT_REPROG_V4, FEAT_BACKLIGHT2, FEAT_CHANGE_HOST]);
    let mut config = vec![0; 12];
    config[0] = 1;
    config[5] = 3;
    fake.state().replies.insert((FEAT_BACKLIGHT2, 0), config);
    fake.state().replies.insert((FEAT_BACKLIGHT2, 2), vec![8, 0, 0, 0]);
    (client, fake)
}

/// Runs what the main loop would until `answers` answers have come, or five seconds pass.
fn pump(engine: &mut Engine, rx: &Receiver<Message>, answers: usize) -> Vec<serde_json::Value> {
    let mut got = Vec::new();
    let until = Instant::now() + Duration::from_secs(5);
    while got.len() < answers && Instant::now() < until {
        if let Ok(Message::Device(key, from)) = rx.recv_timeout(Duration::from_millis(20)) {
            engine.on_device(key, *from);
        }
        got.extend(engine.take_answers());
    }
    got
}

fn config(json: &str) -> Config {
    serde_json::from_str(json).unwrap()
}

#[test]
fn a_slow_write_does_not_hold_up_the_engine() {
    let (mut engine, _rx) = engine();
    let (client, fake) = mouse("m");
    fake.state().delay = Duration::from_millis(500);
    let began = Instant::now();
    engine.configure(config(r#"{"mouse":{"dpi":1200,"buttons":{"back":{"action":"spotlight"}}}}"#));
    engine.add(client);
    engine.press("back", true);
    assert!(began.elapsed() < Duration::from_millis(200), "{:?}", began.elapsed());
    assert_eq!(engine.take_spotlight(), [(true, "back")]);
}

#[test]
fn queued_backlight_changes_are_written_once() {
    let (mut engine, rx) = engine();
    let (client, fake) = keyboard("k");
    fake.state().delay = Duration::from_millis(100);
    engine.add(client);
    for id in 1..=5 {
        engine.set_backlight(id, BacklightPatch { level: Some(3), ..Default::default() });
    }
    let answers = pump(&mut engine, &rx, 5);
    assert_eq!(answers.len(), 5);
    assert!(answers.iter().all(|a| a["error"].is_null()), "{answers:?}");
    assert!(fake.count(FEAT_BACKLIGHT2, 1) <= 2, "{}", fake.count(FEAT_BACKLIGHT2, 1));
}

#[test]
fn a_change_with_no_keyboard_is_refused_at_once() {
    let (mut engine, _rx) = engine();
    engine.set_backlight(7, BacklightPatch::default());
    let answers = engine.take_answers();
    assert_eq!(answers[0]["id"], 7);
    assert_eq!(answers[0]["error"], "Keyboard not connected");
}

#[test]
fn the_keyboard_moves_before_the_mouse() {
    let (mut engine, rx) = engine();
    let (keys, k) = keyboard("k");
    let (pointer, m) = mouse("m");
    k.state().leaves_on = Some((FEAT_CHANGE_HOST, 1));
    m.state().leaves_on = Some((FEAT_CHANGE_HOST, 1));
    engine.add(keys);
    engine.add(pointer);
    engine.switch_hosts(4, vec![("k".into(), 1), ("m".into(), 1)]);
    let answers = pump(&mut engine, &rx, 1);
    assert_eq!(answers[0]["moved"], serde_json::json!(["k", "m"]));
    assert!(answers[0]["error"].is_null());
    assert!(k.first(FEAT_CHANGE_HOST, 1).unwrap() < m.first(FEAT_CHANGE_HOST, 1).unwrap());
}

#[test]
fn a_refused_keyboard_leaves_the_mouse() {
    let (mut engine, rx) = engine();
    let (keys, _k) = keyboard("k");
    let (pointer, m) = mouse("m");
    engine.add(keys);
    engine.add(pointer);
    engine.switch_hosts(4, vec![("k".into(), 1), ("m".into(), 1)]);
    let answers = pump(&mut engine, &rx, 1);
    assert_eq!(answers[0]["moved"], serde_json::json!([]));
    assert!(!answers[0]["error"].is_null());
    assert_eq!(m.count(FEAT_CHANGE_HOST, 1), 0);
}

#[test]
fn stopping_gives_diverted_buttons_back() {
    let (mut engine, _rx) = engine();
    let (client, fake) = mouse("m");
    engine.configure(config(r#"{"mouse":{"buttons":{"gesture":{"action":"copy"}}}}"#));
    engine.add(client);
    let until = Instant::now() + Duration::from_secs(2);
    while fake.count(FEAT_REPROG_V4, 3) == 0 && Instant::now() < until {
        std::thread::sleep(Duration::from_millis(5));
    }
    drop(engine);
    let last = fake.state().asked.iter().rev().find(|(f, n, _)| (*f, *n) == (FEAT_REPROG_V4, 3)).cloned();
    assert_eq!(last.map(|(_, _, p)| p[2]), Some(0x22));
}

#[test]
fn a_silent_device_does_not_block_shutdown() {
    let (mut engine, _rx) = engine();
    let (client, fake) = mouse("m");
    engine.configure(config(r#"{"mouse":{"buttons":{"gesture":{"action":"copy"}}}}"#));
    engine.add(client);
    std::thread::sleep(Duration::from_millis(200));
    fake.state().silent = true;
    let began = Instant::now();
    drop(engine);
    assert!(began.elapsed() < Duration::from_millis(2600), "{:?}", began.elapsed());
}

/// Only Linux names a node by a file, so only there can it be seen to go.
#[cfg(target_os = "linux")]
#[test]
fn a_stuck_device_whose_node_has_gone_is_taken_off_the_list() {
    let (mut engine, _rx) = engine();
    let (mut client, _fake) = mouse("m");
    client.path = "/dev/tactile-no-such-node".into();
    engine.add(client);
    let key = engine.devices[0].key;
    engine.on_device(key, FromDevice::Stuck);
    assert_eq!(engine.devices.len(), 1);
    engine.drop_vanished();
    assert!(engine.devices.is_empty());
}

/// Elsewhere a node is not a file: it has gone when a scan no longer lists it.
#[cfg(not(target_os = "linux"))]
#[test]
fn a_stuck_device_that_is_no_longer_listed_is_taken_off_the_list() {
    let (mut engine, _rx) = engine();
    let (client, _fake) = mouse("m");
    let path = client.path.clone();
    engine.add(client);
    let key = engine.devices[0].key;
    engine.on_device(key, FromDevice::Stuck);
    // Nothing has been listed yet, then the node is still there, then the listing fails.
    for listed in [None, Some(HashSet::from([path])), None] {
        engine.scan_finished(listed);
        engine.drop_vanished();
        assert_eq!(engine.devices.len(), 1);
    }
    engine.scan_finished(Some(HashSet::new()));
    engine.drop_vanished();
    assert!(engine.devices.is_empty());
}

#[test]
fn buttons_the_mouse_has_dropped_are_given_to_us_again() {
    let (mut client, fake) = mouse("m");
    let config = config(r#"{"mouse":{"buttons":{"gesture":{"action":"copy"}}}}"#);
    let written = |fake: &Fake| fake.count(FEAT_REPROG_V4, 3);

    // Never written, as after a reset gave the buttons back.
    apply::enforce_buttons(&mut client, &config);
    assert_eq!(written(&fake), 1);

    fake.state().replies.insert((FEAT_REPROG_V4, 2), vec![0x00, 0xC3, 0x01]);
    apply::enforce_buttons(&mut client, &config);
    assert_eq!(written(&fake), 1, "still ours, so left alone");

    fake.state().replies.insert((FEAT_REPROG_V4, 2), vec![0x00, 0xC3, 0x00]);
    apply::enforce_buttons(&mut client, &config);
    assert_eq!(written(&fake), 2, "dropped, so written again");
}

/// Without Accessibility, a control taken over for something that has to be sent would stop working.
#[cfg(target_os = "macos")]
#[test]
fn only_what_needs_nothing_sent_is_taken_without_accessibility() {
    let (mut other, on_other) = mouse("m");
    let (mut keyboard, on_keyboard) = keyboard("k");
    let copies = config(
        r#"{"mouse":{"buttons":{"gesture":{"action":"copy"},"back":{"action":"paste"}},"thumbSpeed":50},
            "keyboard":{"keys":{"f1":"copy"}}}"#,
    );
    apply::write_unsent_buttons(&mut other, &copies);
    apply::write_unsent_buttons(&mut keyboard, &copies);
    assert_eq!(on_other.count(FEAT_REPROG_V4, 3), 0);
    assert_eq!(on_keyboard.count(FEAT_REPROG_V4, 3), 0);

    let opens = config(r#"{"mouse":{"buttons":{"gesture":{"action":"open:app:com.apple.Safari"}}}}"#);
    apply::write_unsent_buttons(&mut other, &opens);
    assert_eq!(on_other.count(FEAT_REPROG_V4, 3), 1);
}

#[cfg(target_os = "macos")]
#[test]
fn a_ring_button_asks_for_the_ring() {
    let (mut engine, _rx) = engine();
    engine.configure(config(r#"{"mouse":{"buttons":{"gesture":{"action":"actions_ring_open"}}}}"#));
    assert!(engine.on_hidpp(true, HidppEvent::GestureDown));
    assert_eq!(engine.ring_from, Some("gesture"));
}
