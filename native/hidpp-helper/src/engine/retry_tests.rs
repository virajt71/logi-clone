use super::apply::write_settings;
use super::retry::{Reopen, Retry};
use super::*;
use crate::hidpp::fake::Fake;
use crate::hidpp::protocol::*;

fn mouse() -> (HidppClient, Fake) {
    let fake = Fake::new(&[FEAT_REPROG_V4, FEAT_ADJ_DPI]);
    let mut client = HidppClient::with_port(Box::new(fake.clone()), 1);
    assert!(client.probe().unwrap());
    (client, fake)
}

#[test]
fn six_silent_asks_leave_a_device_stuck() {
    let (mut client, fake) = mouse();
    fake.state().silent = true;
    for _ in 0..6 {
        client.ask_status();
        client.poll_events();
        assert!(!client.stuck());
    }
    client.ask_status();
    assert!(client.stuck());
}

#[test]
fn a_device_said_to_be_unreachable_is_not_stuck() {
    let (mut client, fake) = mouse();
    fake.state().refuse.insert((FEAT_IROOT, 1), 0x09);
    for _ in 0..12 {
        client.ask_status();
        client.poll_events();
    }
    assert!(!client.online);
    assert!(!client.stuck());
}

#[test]
fn reopening_waits_twice_as_long_each_time_up_to_a_minute() {
    let start = Instant::now();
    let mut reopen = Reopen::new(start);
    let mut now = start;
    let mut waits = Vec::new();
    for _ in 0..7 {
        let mut waited = 0;
        while !reopen.due(now) {
            now += Duration::from_secs(1);
            waited += 1;
        }
        waits.push(waited);
    }
    assert_eq!(waits, [2, 4, 8, 16, 32, 60, 60]);
}

#[test]
fn a_setting_that_keeps_failing_is_tried_four_times_more_and_then_given_up() {
    let mut retry = Retry::default();
    let waits: Vec<_> = std::iter::from_fn(|| retry.next()).map(|d| d.as_secs()).collect();
    assert_eq!(waits, [1, 3, 9, 27]);
    assert!(retry.gave_up());
}

#[test]
fn a_refused_setting_is_said_to_have_failed() {
    let (mut client, fake) = mouse();
    let config: Config = serde_json::from_str(r#"{"mouse":{"dpi":1200}}"#).unwrap();
    assert!(!write_settings(&mut client, &config, None));
    fake.state().refuse.insert((FEAT_ADJ_DPI, 3), 0x05);
    assert!(write_settings(&mut client, &config, None));
}
