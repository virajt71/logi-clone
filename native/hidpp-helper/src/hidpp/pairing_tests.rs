use super::*;
use std::cell::Cell;

/// A receiver that acknowledges every register and, once a given command arrives, sends its notifications.
#[derive(Default)]
struct Fake {
    /// (register, first parameter) that triggers, and what is then sent.
    script: Vec<(u8, u8, Vec<Vec<u8>>)>,
    pending: RefCell<VecDeque<Vec<u8>>>,
    writes: RefCell<Vec<Vec<u8>>>,
    /// Fails reads once this register has been written.
    unplug_after: Option<u8>,
    refuse: Option<u8>,
    /// Questions about this entry left without an answer before one is given.
    silent: Cell<(u8, u32)>,
}

fn report(bytes: &[u8]) -> Vec<u8> {
    let mut out = bytes.to_vec();
    out.resize(20, 0);
    out
}

impl Fake {
    fn wrote(&self, register: u8, first: u8) -> bool {
        self.writes.borrow().iter().any(|w| w[2] & 0x01 == 0 && w[3] == register && w[4] == first)
    }
}

impl Port for Fake {
    fn write(&self, m: &[u8]) -> Result<()> {
        self.writes.borrow_mut().push(m.to_vec());
        let (sub, register, first) = (m[2], m[3], m[4]);
        let mut pending = self.pending.borrow_mut();
        if self.refuse == Some(register) {
            pending.push_back(report(&[0x10, 0xFF, 0x8F, sub, register, 0x05]));
        } else if sub == GET_LONG_REGISTER && self.silent.get().0 == first && self.silent.get().1 > 0 {
            self.silent.set((first, self.silent.get().1 - 1));
        } else if sub == GET_LONG_REGISTER {
            // Only slot 1 is taken, by a keyboard, until a new device is paired into slot 2.
            let entry = match first {
                0x20 => Some(vec![0x10, 0x08, 0x40, 0x82, 0, 0, 0x01]),
                0x21 => Some(vec![0x10, 0x08, 0x40, 0x82, 0, 0, 0x02]),
                0x41 => Some(b"\x05Mouse".to_vec()),
                _ => None,
            };
            let taken = first != 0x21 || self.wrote(UNIFYING_PAIRING, 0x01);
            match entry.filter(|_| taken) {
                Some(data) => {
                    let mut r = vec![0x11, 0xFF, sub, register, first];
                    r.extend(data);
                    pending.push_back(report(&r));
                }
                None => pending.push_back(report(&[0x10, 0xFF, 0x8F, sub, register, 0x03])),
            }
        } else {
            pending.push_back(report(&[0x10, 0xFF, sub, register]));
        }
        for (r, f, then) in &self.script {
            if *r == register && *f == first && sub != GET_SHORT && sub != GET_LONG_REGISTER {
                pending.extend(then.clone());
            }
        }
        Ok(())
    }

    fn read(&self, _: i32) -> Result<Option<Vec<u8>>> {
        let next = self.pending.borrow_mut().pop_front();
        let unplugged = self.unplug_after.is_some_and(|r| self.writes.borrow().iter().any(|w| w[3] == r));
        if next.is_none() && unplugged {
            return Err(hidapi::HidError::HidApiError { message: "gone".into() }.into());
        }
        if next.is_none() {
            std::thread::sleep(Duration::from_millis(1));
        }
        Ok(next)
    }
}

fn quick() -> Limits {
    let ms = Duration::from_millis;
    Limits { reply: ms(50), search: ms(80), confirm: ms(80) }
}

fn run(fake: &Fake, kind: Kind, cancel: bool) -> Vec<Progress> {
    let mut said = Vec::new();
    let flag = AtomicBool::new(false);
    pair(fake, kind, &flag, quick(), &mut |p| {
        if cancel && p == Progress::Searching {
            flag.store(true, Ordering::Relaxed);
        }
        said.push(p);
    });
    said
}

fn discovered(authentication: u8, kind: u8) -> Vec<Vec<u8>> {
    let mut about = report(&[0x11, 0xFF, DISCOVERED, 7, 0, 0, 0, kind]);
    about[10..16].copy_from_slice(&[1, 2, 3, 4, 5, 6]);
    about[18] = authentication;
    let mut name = report(&[0x11, 0xFF, DISCOVERED, 7, 0, 1, 3]);
    name[7..10].copy_from_slice(b"Key");
    vec![about, name]
}

fn bolt(authentication: u8, kind: u8, status: &[u8]) -> Fake {
    let mut passkey = report(&[0x11, 0xFF, PASSKEY, 0]);
    passkey[4..10].copy_from_slice(b"000005");
    Fake {
        script: vec![
            (BOLT_DISCOVERY, OPEN_SECONDS, discovered(authentication, kind)),
            (BOLT_PAIRING, 0x01, vec![passkey, report(status)]),
        ],
        ..Fake::default()
    }
}

#[test]
fn a_bolt_keyboard_is_found_shown_its_passkey_and_paired() {
    let fake = bolt(0x01, 1, &[0x11, 0xFF, PAIRING_STATUS, 0x02, 0]);
    let said = run(&fake, Kind::Bolt, false);
    assert_eq!(said[1], Progress::Found { name: "Key".into() });
    assert_eq!(said[2], Progress::Passkey { name: "Key".into(), passkey: "000005".into(), clicks: None });
    assert_eq!(said[3], Progress::Success { name: "Key".into(), kind: Some("keyboard") });
    let writes = fake.writes.borrow();
    let pairing = writes.iter().find(|w| w[3] == BOLT_PAIRING).unwrap();
    assert_eq!(pairing[..14], [LONG_ID, 0xFF, 0x82, 0xC1, 0x01, 0, 1, 2, 3, 4, 5, 6, 0x01, 20]);
    // The notification flag it turned on is turned off again.
    assert_eq!(writes.last().unwrap()[2..6], [SET_SHORT, NOTIFICATIONS, 0, 0]);
}

#[test]
fn a_mouse_gets_clicks_and_a_rejected_passkey_is_a_failure() {
    let fake = bolt(0x02, 2, &[0x11, 0xFF, PAIRING_STATUS, 0x00, 0x02]);
    let said = run(&fake, Kind::Bolt, false);
    let Progress::Passkey { clicks: Some(clicks), .. } = &said[2] else { panic!("{said:?}") };
    assert_eq!(clicks[7..], ["right", "left", "right"]);
    assert!(matches!(said.last(), Some(Progress::Failed { .. })));
    assert!(fake.wrote(BOLT_PAIRING, 0x02));
}

#[test]
fn silence_times_out_and_stops_the_search() {
    let fake = Fake::default();
    assert_eq!(run(&fake, Kind::Bolt, false).last(), Some(&Progress::Timeout));
    assert!(fake.writes.borrow().iter().any(|w| w[3] == BOLT_DISCOVERY && w[5] == 0x02));
}

#[test]
fn cancelling_closes_what_was_opened() {
    let fake = Fake::default();
    assert_eq!(run(&fake, Kind::Unifying, true).last(), Some(&Progress::Cancelled));
    assert!(fake.wrote(UNIFYING_PAIRING, 0x02));
    let fake = Fake::default();
    assert_eq!(run(&fake, Kind::Bolt, true).last(), Some(&Progress::Cancelled));
    assert!(fake.writes.borrow().iter().any(|w| w[3] == BOLT_DISCOVERY && w[5] == 0x02));
}

#[test]
fn a_unifying_device_in_a_new_slot_is_paired() {
    let fake = Fake {
        script: vec![(
            UNIFYING_PAIRING,
            0x01,
            vec![
                report(&[0x10, 0xFF, UNIFYING_LOCK, 0x01, 0]),
                // One already paired waking up is not the new one.
                report(&[0x10, 0x01, DEVICE_CONNECTION, 0x04, 0x02]),
                report(&[0x10, 0x02, DEVICE_CONNECTION, 0x04, 0x02]),
                report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0]),
            ],
        )],
        ..Fake::default()
    };
    let said = run(&fake, Kind::Unifying, false);
    assert_eq!(said.last(), Some(&Progress::Success { name: "Mouse".into(), kind: Some("mouse") }));
}

#[test]
fn a_new_slot_counts_before_its_link_is_up() {
    // As read from the real receiver: the lock closes after the new device's notices.
    let notices = vec![
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x01, 0]),
        report(&[0x10, 0x02, DEVICE_CONNECTION, 0x04, 0x62, 0x82, 0x40]),
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0]),
    ];
    let fake = Fake { script: vec![(UNIFYING_PAIRING, 0x01, notices)], ..Fake::default() };
    assert!(matches!(run(&fake, Kind::Unifying, false).last(), Some(Progress::Success { .. })));
}

#[test]
fn a_receiver_slow_to_list_the_new_device_is_asked_again() {
    // As on real hardware: paired, then no answer about the new slot.
    let notices = vec![
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x01, 0]),
        report(&[0x10, 0x02, DEVICE_CONNECTION, 0x04, 0x62, 0x82, 0x40]),
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0]),
    ];
    let script = vec![(UNIFYING_PAIRING, 0x01, notices)];
    // Asked once before pairing, which is answered; the two after it are not.
    let fake = Fake { script, ..Fake::default() };
    let mut said = Vec::new();
    pair(&fake, Kind::Unifying, &AtomicBool::new(false), quick(), &mut |p| {
        if p == Progress::Searching {
            fake.silent.set((0x21, 2));
        }
        said.push(p);
    });
    assert!(matches!(said.last(), Some(Progress::Success { .. })), "{said:?}");
}

#[test]
fn a_notice_without_a_pairing_entry_is_not_success() {
    // Slot 3 has no entry in this receiver, whatever its notice says.
    let notices = vec![
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x01, 0]),
        report(&[0x10, 0x03, DEVICE_CONNECTION, 0x04, 0x02, 0x82, 0x40]),
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0]),
    ];
    let fake = Fake { script: vec![(UNIFYING_PAIRING, 0x01, notices)], ..Fake::default() };
    assert!(matches!(run(&fake, Kind::Unifying, false).last(), Some(Progress::Failed { .. })));
}

#[test]
fn a_paired_device_reconnecting_is_named_and_not_called_a_pairing() {
    let notices = vec![
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x01, 0]),
        report(&[0x10, 0x01, DEVICE_CONNECTION, 0x04, 0xA2, 0x82, 0x40]),
        report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0x01]),
    ];
    let fake = Fake { script: vec![(UNIFYING_PAIRING, 0x01, notices)], ..Fake::default() };
    assert!(matches!(run(&fake, Kind::Unifying, false).last(), Some(Progress::Existing { .. })));
}

#[test]
fn a_unifying_lock_that_closes_with_nothing_is_a_timeout() {
    let closed = report(&[0x10, 0xFF, UNIFYING_LOCK, 0x00, 0x01]);
    let fake = Fake { script: vec![(UNIFYING_PAIRING, 0x01, vec![closed])], ..Fake::default() };
    assert_eq!(run(&fake, Kind::Unifying, false).last(), Some(&Progress::Timeout));
}

#[test]
fn unplugging_and_refusal_are_reported() {
    let fake = Fake { unplug_after: Some(BOLT_DISCOVERY), ..Fake::default() };
    let said = run(&fake, Kind::Bolt, false);
    assert_eq!(
        said.last(),
        Some(&Progress::Failed { error: "The receiver was unplugged or stopped responding".into() })
    );
    let fake = Fake { refuse: Some(BOLT_DISCOVERY), ..Fake::default() };
    let Some(Progress::Failed { error }) = run(&fake, Kind::Bolt, false).pop() else { panic!() };
    assert!(error.contains("refused"), "{error}");
}

#[cfg(target_os = "linux")]
#[test]
fn only_logitech_receivers_with_a_command_page_count() {
    assert_eq!(kind_of("HID_ID=0003:0000046D:0000C548\n"), Some(Kind::Bolt));
    assert_eq!(kind_of("HID_ID=0003:0000046D:0000C52B\n"), Some(Kind::Unifying));
    assert_eq!(kind_of("HID_ID=0003:0000046D:00004082\n"), None);
    assert!(takes_commands(&[0x05, 0x01, 0x06, 0x00, 0xFF]));
    assert!(!takes_commands(&[0x05, 0x01]));
}

/// Opens pairing on the real receivers and cancels at once; nothing is paired. Run by hand.
#[test]
#[ignore]
fn real_receivers_open_and_close_pairing() {
    let api = hidapi::HidApi::new().unwrap();
    for receiver in receivers() {
        let device = crate::transport::open(&api, &std::ffi::CString::new(receiver.id.clone()).unwrap()).unwrap();
        for cancel in [true, false] {
            if !cancel && std::env::var_os("PAIRING_TIMEOUT").is_none() {
                continue;
            }
            let flag = AtomicBool::new(false);
            let started = Instant::now();
            pair(&device, receiver.kind, &flag, Limits::default(), &mut |p| {
                println!("{:?} {:?} after {:?}", receiver.kind, p, started.elapsed());
                if cancel && p == Progress::Searching {
                    flag.store(true, Ordering::Relaxed);
                }
            });
        }
    }
}
