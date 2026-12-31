#[cfg(test)]
mod parsing {
    use crate::hidpp::protocol::*;

    #[test]
    fn test_feature_constants() {
        assert_eq!(FEAT_IROOT, 0x0000);
        assert_eq!(FEAT_REPROG_V4, 0x1B04);
        assert_eq!(FEAT_ADJ_DPI, 0x2201);
        assert_eq!(FEAT_BACKLIGHT2, 0x1982);
        assert_eq!(FEAT_UNIFIED_BATTERY, 0x1004);
        assert_eq!(FEAT_BATTERY_STATUS, 0x1000);
        assert_eq!(FEAT_BATTERY_VOLTAGE, 0x1001);
    }

    #[test]
    fn test_unified_battery_status_labels() {
        assert_eq!(unified_battery_status_label(0), "discharging");
        assert_eq!(unified_battery_status_label(1), "charging");
        assert_eq!(unified_battery_status_label(3), "full");
        assert_eq!(unified_battery_status_label(4), "charging_slow");
        assert_eq!(unified_battery_status_label(7), "charging_error");
        assert_eq!(unified_battery_status_label(99), "unknown");
    }

    #[test]
    fn test_legacy_battery_status_labels() {
        assert_eq!(legacy_status_label(0), "discharging");
        assert_eq!(legacy_status_label(1), "recharging");
        assert_eq!(legacy_status_label(3), "full");
        assert_eq!(legacy_status_label(7), "other");
        assert_eq!(legacy_status_label(55), "unknown");
    }

    // ---- level byte was previously ignored; now decoded ----
}

#[cfg(test)]
mod reply_tests {
    use crate::hidpp::protocol::*;

    #[test]
    fn takes_only_the_reply_from_the_same_slot() {
        let raw = [LONG_ID, 2, 0x05, 0x1A, 7, 0, 0];
        assert_eq!(classify_reply(&raw, 2, 0x05, 0x1A), Reply::Data(vec![7, 0, 0]));
        assert_eq!(classify_reply(&raw, 1, 0x05, 0x1A), Reply::Other);
        assert_eq!(classify_reply(&raw, 2, 0x06, 0x1A), Reply::Other);
    }

    #[test]
    fn recognises_both_error_forms() {
        assert_eq!(classify_reply(&[LONG_ID, 2, 0xFF, 0x05, 0x1A, 2], 2, 0x05, 0x1A), Reply::Error(2));
        assert_eq!(classify_reply(&[SHORT_ID, 3, 0x8F, 0x00, 0x0A, 9, 0], 3, 0x00, 0x0A), Reply::Error(9));
        assert_eq!(classify_reply(&[SHORT_ID, 3, 0x8F, 0x00, 0x0A, 9, 0], 1, 0x00, 0x0A), Reply::Other);
    }
}

#[cfg(test)]
mod voltage_tests {
    use crate::hidpp::protocol::*;

    #[test]
    fn test_voltage_battery_status_labels() {
        assert_eq!(voltage_battery_status_label(0), "discharging");
        assert_eq!(voltage_battery_status_label(1), "charging");
        assert_eq!(voltage_battery_status_label(2), "charging_fast");
        assert_eq!(voltage_battery_status_label(3), "full");
        assert_eq!(voltage_battery_status_label(4), "charging_slow");
        assert_eq!(voltage_battery_status_label(5), "invalid_battery");
        assert_eq!(voltage_battery_status_label(7), "charging_error");
        assert_eq!(voltage_battery_status_label(99), "unknown");
    }

    #[test]
    fn test_parse_voltage_battery() {
        let (mv, status) = parse_voltage_battery(&[0x0F, 0xA0, 1]).unwrap();
        assert_eq!(mv, 0x0FA0); // 4000 mV
        assert_eq!(status, "charging");
    }

    #[test]
    fn test_parse_voltage_battery_short_payload() {
        assert!(parse_voltage_battery(&[]).is_none());
        assert!(parse_voltage_battery(&[0x0F]).is_none());
    }
}

#[test]
fn error_replies_and_link_notices_are_told_apart() {
    use super::{is_error_report, slot_come_back};
    // A receiver refusing a question about an absent device, seen on the real Bolt receiver.
    assert!(is_error_report(&[0x10, 0x01, 0x8F, 0x00, 0x0A, 0x04, 0x00]));
    assert!(!is_error_report(&[0x11, 0x01, 0x04, 0x00, 0x01, 0x01, 0x00]));
    assert_eq!(slot_come_back(&[0x10, 0x01, 0x41, 0x10, 0x01, 0x66, 0xB3]), Some(1));
    assert_eq!(slot_come_back(&[0x10, 0x01, 0x41, 0x10, 0x41, 0x66, 0xB3]), None);
}

#[test]
fn reports_cut_short_are_passed_over() {
    for length in 0..7 {
        let cut = vec![0x10; length];
        assert_eq!(super::slot_come_back(&cut), None);
        // Under four bytes it cannot say what it answers.
        if length < 4 {
            assert!(matches!(super::protocol::classify_reply(&cut, 0x10, 0x10, 0x10), super::protocol::Reply::Other));
        }
        assert!(super::keyboard::parse_backlight(&cut, &cut).is_none());
        assert_eq!(super::keyboard::layouts_of(&[cut], true), None);
    }
}

#[cfg(test)]
mod identity {
    use crate::hidpp::fake::Fake;
    use crate::hidpp::protocol::*;
    use crate::hidpp::HidppClient;

    fn client(fake: &Fake) -> HidppClient {
        HidppClient::with_port(Box::new(fake.clone()), 1)
    }

    /// Seen with a keyboard waking while the mouse was being read: it was taken to have a pointer speed.
    #[test]
    fn a_late_repeat_of_an_answer_is_not_taken_for_the_next() {
        let keyboard = Fake::new(&[FEAT_REPROG_V4]);
        keyboard.state().repeats = true;
        let (first, other) = (client(&keyboard), client(&Fake::new(&[])));
        assert_eq!(first.find_feature(FEAT_REPROG_V4).unwrap(), Some(1));
        // Another device's thread asks just often enough for the numbering to come round again.
        for _ in 0..7 {
            other.find_feature(FEAT_ADJ_DPI).unwrap();
        }
        assert_eq!(first.find_feature(FEAT_ADJ_DPI).unwrap(), None);
    }

    #[test]
    fn a_device_reporting_two_features_in_one_place_is_read_again() {
        let fake = Fake::new(&[FEAT_REPROG_V4]);
        fake.state().replies.insert((FEAT_IROOT, 0), vec![1]);
        assert!(client(&fake).probe().is_err());
    }
}

#[cfg(test)]
mod remembered {
    use crate::hidpp::cache;
    use crate::hidpp::device::Profile;
    use crate::hidpp::fake::Fake;
    use crate::hidpp::protocol::*;
    use crate::hidpp::HidppClient;
    use std::collections::HashMap;

    fn keyboard(unit: u8) -> Fake {
        let fake = Fake::new(&[FEAT_REPROG_V4, FEAT_BACKLIGHT2, FEAT_DEVICE_INFO]);
        let mut info = vec![0; 13];
        info[1..5].copy_from_slice(&[unit; 4]);
        fake.state().replies.insert((FEAT_DEVICE_INFO, 0), info);
        fake
    }

    fn client(fake: &Fake) -> HidppClient {
        HidppClient::with_port(Box::new(fake.clone()), 1)
    }

    fn read(fake: &Fake) -> Profile {
        let mut first = client(fake);
        assert!(first.probe().unwrap());
        first.profile().unwrap()
    }

    fn asked(fake: &Fake) -> usize {
        fake.state().asked.len()
    }

    #[test]
    fn a_device_read_before_is_known_after_three_questions() {
        let fake = keyboard(7);
        let saved = serde_json::to_string(&read(&fake)).unwrap();
        let before = asked(&fake);

        let mut again = client(&fake);
        assert!(again.restore(&serde_json::from_str(&saved).unwrap()).unwrap());
        assert_eq!(asked(&fake) - before, 2, "where its buttons are, and which device it is");
        assert!(before > 8, "reading it all takes many more: {before}");
        assert_eq!(again.unit_id, "07070707");
        assert!(!again.is_mouse() && again.has_backlight() && again.restored);
    }

    #[test]
    fn another_device_in_its_place_is_read_from_the_start() {
        let saved = read(&keyboard(7));
        assert!(!client(&keyboard(8)).restore(&saved).unwrap());
    }

    #[test]
    fn what_was_read_is_kept_until_the_program_changes() {
        let path = std::env::temp_dir().join(format!("tactile-cache-{}.json", std::process::id()));
        let devices = HashMap::from([(cache::key(0xC548, 1), read(&keyboard(7)))]);
        cache::save(&path, "one", &devices).unwrap();
        assert!(cache::load(&path, "one").contains_key("c548:1"));
        // An update may read more of a device than the last one did.
        assert!(cache::load(&path, "two").is_empty());

        std::fs::write(&path, "not json").unwrap();
        assert!(cache::load(&path, "one").is_empty());
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn a_saved_reading_that_makes_no_sense_is_dropped() {
        let path = std::env::temp_dir().join(format!("tactile-cache-bad-{}.json", std::process::id()));
        let devices = HashMap::from([(cache::key(0xC548, 1), read(&keyboard(7)))]);
        cache::save(&path, "one", &devices).unwrap();
        // Two features in one place, as the keyboard taken for a mouse had.
        let text = std::fs::read_to_string(&path).unwrap().replace("\"dpi_idx\":null", "\"dpi_idx\":1");
        std::fs::write(&path, text).unwrap();
        assert!(cache::load(&path, "one").is_empty());
        let _ = std::fs::remove_file(&path);
    }
}
