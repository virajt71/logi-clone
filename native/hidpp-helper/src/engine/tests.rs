use super::*;

fn config(json: &str) -> Config {
    serde_json::from_str(json).unwrap()
}

#[test]
fn scans_follow_closely_only_just_after_launch() {
    let secs = |s| Some(Duration::from_secs(s));
    assert!(scan_due(Duration::ZERO, None, None, false));
    assert!(!scan_due(Duration::from_secs(5), secs(1), Some(Duration::from_millis(500)), false));
    assert!(scan_due(Duration::from_secs(5), secs(2), secs(1), false));
    assert!(!scan_due(Duration::from_secs(60), secs(2), secs(2), false));
    assert!(scan_due(Duration::from_secs(60), secs(10), secs(9), false));
    // A device that is away is looked for much sooner.
    assert!(scan_due(Duration::from_secs(60), secs(2), secs(1), true));
    assert!(!scan_due(Duration::from_secs(60), secs(2), Some(Duration::from_millis(500)), true));
}

#[test]
fn an_empty_configuration_takes_nothing() {
    assert!(!rules_for(&config("{}")).needs_grab());
}

#[test]
fn hidpp_buttons_and_device_settings_need_no_grab() {
    let c = config(r#"{"mouse":{"dpi":1000,"buttons":{"gesture":{"action":"copy"},"shift":{"action":"none"}}}}"#);
    assert!(!rules_for(&c).needs_grab());
}

#[test]
fn a_remapped_side_button_is_taken() {
    let c = config(
        r#"{"mouse":{"buttons":{"back":{"gestures":{"left":"copy","right":"paste","up":"none","down":"none","click":"undo"}}}}}"#,
    );
    let rules = rules_for(&c);
    assert!(rules.needs_grab());
    assert!(rules.taken.contains(&Key::BTN_SIDE.0) && rules.gestures.contains(&Key::BTN_SIDE.0));
}
#[test]
fn configure_releases_held_mouse_button_on_change() {
    let (tx, _rx) = channel();
    let mut engine = Engine::new(tx).unwrap();
    engine.configure(config(r#"{"mouse":{"buttons":{"middle":{"action":"mouse_back_click"}}}}"#));
    engine.pressed.insert("middle", Key::BTN_SIDE);
    engine.configure(Config::default());
    assert!(!engine.pressed.contains_key("middle"));
}

#[test]
fn the_pointer_effect_lasts_as_long_as_its_control() {
    let (tx, _rx) = channel();
    let mut engine = Engine::new(tx).unwrap();
    let spot = r#"{"action":"spotlight"}"#;
    engine.configure(config(&format!(r#"{{"mouse":{{"buttons":{{"back":{spot},"forward":{spot}}}}}}}"#)));
    engine.press("back", true);
    // Only one control holds it at a time.
    engine.press("forward", true);
    engine.press("forward", false);
    assert_eq!(engine.take_spotlight(), [(true, "back")]);
    engine.press("back", false);
    assert_eq!(engine.take_spotlight(), [(false, "back")]);
}

#[test]
fn rebinding_a_held_control_releases_the_pointer_effect() {
    let (tx, _rx) = channel();
    let mut engine = Engine::new(tx).unwrap();
    engine.configure(config(r#"{"mouse":{"buttons":{"back":{"action":"spotlight"}}}}"#));
    engine.press("back", true);
    engine.configure(Config::default());
    assert_eq!(engine.take_spotlight(), [(true, "back"), (false, "back")]);
}

#[test]
fn next_wait_shrinks_for_scheduled_release() {
    let (tx, _rx) = channel();
    let mut engine = Engine::new(tx).unwrap();
    engine.scheduled_releases.push((Instant::now() + Duration::from_millis(2), vec![Key::KEY_C]));
    assert!(engine.next_wait() <= Duration::from_millis(5));
}
