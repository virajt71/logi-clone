use super::fake::Fake;
use super::port::{Port, Recorder, Replay};
use super::protocol::*;
use super::HidppClient;

fn mouse() -> Fake {
    let fake = Fake::new(&[FEAT_REPROG_V4, FEAT_ADJ_DPI, FEAT_SMART_SHIFT_ENHANCED, FEAT_UNIFIED_BATTERY]);
    fake.state().replies.insert((FEAT_ADJ_DPI, 2), vec![0, 0x03, 0xE8]);
    fake
}

#[test]
fn a_probe_finds_the_features_a_mouse_has() {
    let mut client = HidppClient::with_port(Box::new(mouse()), 1);
    assert!(client.probe().unwrap());
    assert!(client.is_mouse() && client.has_smart_shift() && !client.has_backlight());
    assert_eq!(client.read_dpi(), Some(1000));
}

#[test]
fn a_probe_of_a_keyboard_is_not_taken_for_a_mouse() {
    let fake = Fake::new(&[FEAT_REPROG_V4, FEAT_BACKLIGHT2, FEAT_UNIFIED_BATTERY]);
    let mut client = HidppClient::with_port(Box::new(fake), 2);
    assert!(client.probe().unwrap());
    assert!(!client.is_mouse() && client.has_backlight());
}

#[test]
fn a_late_reply_is_not_taken_for_the_next_request() {
    let fake = mouse();
    let mut client = HidppClient::with_port(Box::new(fake.clone()), 1);
    client.probe().unwrap();
    // An answer to the same question asked before, under another software id.
    fake.send(&[0x11, 1, 2, 0x20, 0, 0xFF, 0xFF]);
    assert_eq!(client.read_dpi(), Some(1000));
}

#[test]
fn a_recorded_exchange_can_be_played_back() {
    let dir = std::env::temp_dir().join(format!("tactile-trace-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let file = dir.join("mouse.trace");
    {
        let port = Recorder::new(Box::new(mouse()), &file).unwrap();
        let mut client = HidppClient::with_port(Box::new(port), 1);
        client.probe().unwrap();
        assert_eq!(client.read_dpi(), Some(1000));
    }
    let replay: Box<dyn Port + Send> = Box::new(Replay::parse(&std::fs::read_to_string(&file).unwrap()));
    let mut client = HidppClient::with_port(replay, 1);
    assert!(client.probe().unwrap());
    assert_eq!(client.read_dpi(), Some(1000));
    std::fs::remove_dir_all(&dir).unwrap();
}
