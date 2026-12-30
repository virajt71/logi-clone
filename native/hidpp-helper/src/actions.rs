//! Action ids and the input they produce. Window shortcuts follow the defaults of KDE Plasma, or of Windows.

use crate::keys::Key;

#[derive(Debug, PartialEq)]
pub enum Output {
    Keys(Vec<Key>),
    /// A mouse button, held as long as the physical one.
    Mouse(Key),
    Ring,
    /// The on-screen pointer effect, shown while the button is held.
    Spotlight,
    ToggleSmartShift,
    /// One step brighter or dimmer on the keyboard.
    Backlight(i8),
    Nothing,
}

pub fn output(id: &str) -> Option<Output> {
    use Key as K;
    let ctrl = K::KEY_LEFTCTRL;
    let shift = K::KEY_LEFTSHIFT;
    let alt = K::KEY_LEFTALT;
    let meta = K::KEY_LEFTMETA;
    if let Some(combo) = id.strip_prefix("custom:") {
        let keys: Option<Vec<Key>> = combo.split('+').map(key_named).collect();
        return keys.map(Output::Keys);
    }
    Some(match id {
        "none" => Output::Nothing,
        "actions_ring_open" => Output::Ring,
        "spotlight" => Output::Spotlight,
        "toggle_smart_shift" => Output::ToggleSmartShift,
        "backlight_up" => Output::Backlight(1),
        "backlight_down" => Output::Backlight(-1),
        "mouse_left_click" => Output::Mouse(K::BTN_LEFT),
        "mouse_middle_click" => Output::Mouse(K::BTN_MIDDLE),
        "mouse_right_click" => Output::Mouse(K::BTN_RIGHT),
        "mouse_back_click" => Output::Mouse(K::BTN_SIDE),
        "mouse_forward_click" => Output::Mouse(K::BTN_EXTRA),
        _ => Output::Keys(match id {
            "copy" => vec![ctrl, K::KEY_C],
            "paste" => vec![ctrl, K::KEY_V],
            "cut" => vec![ctrl, K::KEY_X],
            "undo" => vec![ctrl, K::KEY_Z],
            "redo" => vec![ctrl, shift, K::KEY_Z],
            "new_tab" => vec![ctrl, K::KEY_T],
            "tab_prev" => vec![ctrl, K::KEY_PAGEUP],
            "tab_next" => vec![ctrl, K::KEY_PAGEDOWN],
            "switch_application" => vec![alt, K::KEY_TAB],
            "task_view" => vec![meta, if cfg!(windows) { K::KEY_TAB } else { K::KEY_W }],
            "show_desktop" => vec![meta, K::KEY_D],
            "start_menu" => vec![meta],
            "desktop_left" => vec![meta, ctrl, K::KEY_LEFT],
            "desktop_right" => vec![meta, ctrl, K::KEY_RIGHT],
            "snap_left" => vec![meta, K::KEY_LEFT],
            "snap_right" => vec![meta, K::KEY_RIGHT],
            "maximize_window" => vec![meta, if cfg!(windows) { K::KEY_UP } else { K::KEY_PAGEUP }],
            "minimize_window" => vec![meta, if cfg!(windows) { K::KEY_DOWN } else { K::KEY_PAGEDOWN }],
            "close_window" => vec![alt, K::KEY_F4],
            "lock" => vec![meta, K::KEY_L],
            "emoji" => vec![meta, K::KEY_DOT],
            "home_folder" => vec![meta, K::KEY_E],
            "print_screen" => vec![K::KEY_SYSRQ],
            "screenshot_area" => vec![meta, shift, if cfg!(windows) { K::KEY_S } else { K::KEY_SYSRQ }],
            "calculator" => vec![K::KEY_CALC],
            "volume_up" => vec![K::KEY_VOLUMEUP],
            "volume_down" => vec![K::KEY_VOLUMEDOWN],
            "volume_mute" => vec![K::KEY_MUTE],
            "play_pause" => vec![K::KEY_PLAYPAUSE],
            "next_track" => vec![K::KEY_NEXTSONG],
            "prev_track" => vec![K::KEY_PREVIOUSSONG],
            "stop" => vec![K::KEY_STOPCD],
            "brightness_up" => vec![K::KEY_BRIGHTNESSUP],
            "brightness_down" => vec![K::KEY_BRIGHTNESSDOWN],
            "zoom_in" => vec![ctrl, K::KEY_EQUAL],
            "zoom_out" => vec![ctrl, K::KEY_MINUS],
            "zoom_reset" => vec![ctrl, K::KEY_0],
            "rotate_left" => vec![ctrl, shift, K::KEY_R],
            "rotate_right" => vec![ctrl, K::KEY_R],
            "pan_left" => vec![K::KEY_LEFT],
            "pan_right" => vec![K::KEY_RIGHT],
            "pan_up" => vec![K::KEY_UP],
            "pan_down" => vec![K::KEY_DOWN],
            "right_ctrl" => vec![K::KEY_RIGHTCTRL],
            "mic_mute" => vec![K::KEY_MICMUTE],
            "context_menu" => vec![K::KEY_COMPOSE],
            "insert" => vec![K::KEY_INSERT],
            "home" => vec![K::KEY_HOME],
            "end" => vec![K::KEY_END],
            "page_up" => vec![K::KEY_PAGEUP],
            "page_down" => vec![K::KEY_PAGEDOWN],
            _ => return None,
        }),
    })
}

/// Key names as the app records them, lower-cased. Positions are those of a US layout.
fn key_named(name: &str) -> Option<Key> {
    const NAMES: &str = "a b c d e f g h i j k l m n o p q r s t u v w x y z 0 1 2 3 4 5 6 7 8 9 \
                         f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12";
    use Key as K;
    const CODES: [Key; 48] = [
        K::KEY_A,
        K::KEY_B,
        K::KEY_C,
        K::KEY_D,
        K::KEY_E,
        K::KEY_F,
        K::KEY_G,
        K::KEY_H,
        K::KEY_I,
        K::KEY_J,
        K::KEY_K,
        K::KEY_L,
        K::KEY_M,
        K::KEY_N,
        K::KEY_O,
        K::KEY_P,
        K::KEY_Q,
        K::KEY_R,
        K::KEY_S,
        K::KEY_T,
        K::KEY_U,
        K::KEY_V,
        K::KEY_W,
        K::KEY_X,
        K::KEY_Y,
        K::KEY_Z,
        K::KEY_0,
        K::KEY_1,
        K::KEY_2,
        K::KEY_3,
        K::KEY_4,
        K::KEY_5,
        K::KEY_6,
        K::KEY_7,
        K::KEY_8,
        K::KEY_9,
        K::KEY_F1,
        K::KEY_F2,
        K::KEY_F3,
        K::KEY_F4,
        K::KEY_F5,
        K::KEY_F6,
        K::KEY_F7,
        K::KEY_F8,
        K::KEY_F9,
        K::KEY_F10,
        K::KEY_F11,
        K::KEY_F12,
    ];
    if let Some(i) = NAMES.split_whitespace().position(|n| n == name) {
        return Some(CODES[i]);
    }
    Some(match name {
        "ctrl" => K::KEY_LEFTCTRL,
        "shift" => K::KEY_LEFTSHIFT,
        "alt" => K::KEY_LEFTALT,
        "super" => K::KEY_LEFTMETA,
        "tab" => K::KEY_TAB,
        "space" => K::KEY_SPACE,
        "enter" => K::KEY_ENTER,
        "escape" => K::KEY_ESC,
        "backspace" => K::KEY_BACKSPACE,
        "delete" => K::KEY_DELETE,
        "insert" => K::KEY_INSERT,
        "home" => K::KEY_HOME,
        "end" => K::KEY_END,
        "pageup" => K::KEY_PAGEUP,
        "pagedown" => K::KEY_PAGEDOWN,
        "arrowleft" => K::KEY_LEFT,
        "arrowright" => K::KEY_RIGHT,
        "arrowup" => K::KEY_UP,
        "arrowdown" => K::KEY_DOWN,
        "printscreen" => K::KEY_SYSRQ,
        "-" => K::KEY_MINUS,
        "=" => K::KEY_EQUAL,
        "[" => K::KEY_LEFTBRACE,
        "]" => K::KEY_RIGHTBRACE,
        ";" => K::KEY_SEMICOLON,
        "'" => K::KEY_APOSTROPHE,
        "`" => K::KEY_GRAVE,
        "\\" => K::KEY_BACKSLASH,
        "," => K::KEY_COMMA,
        "." => K::KEY_DOT,
        "/" => K::KEY_SLASH,
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_a_recorded_shortcut() {
        assert_eq!(
            output("custom:ctrl+shift+a"),
            Some(Output::Keys(vec![Key::KEY_LEFTCTRL, Key::KEY_LEFTSHIFT, Key::KEY_A]))
        );
        assert_eq!(output("custom:ctrl+nope"), None);
    }

    #[test]
    fn unknown_ids_produce_nothing() {
        assert_eq!(output("launch_rockets"), None);
    }
}
