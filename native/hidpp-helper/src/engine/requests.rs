//! What the app asks for by name. A device's own thread does the work; the answer comes when it is done.

use super::*;
use serde_json::{json, Value};

/// A request the app is waiting on, sent to one device or several.
pub(super) struct Waiting {
    kind: &'static str,
    id: u32,
    left: HashSet<u64>,
    error: Option<String>,
    /// The keys being switched off, to keep once the keyboard has them.
    disabled: Option<Vec<String>>,
}

/// Devices being sent to other computers, one after another.
pub(super) struct Switching {
    id: u32,
    moves: std::collections::VecDeque<(String, u8)>,
    moved: Vec<String>,
    /// The serial asked, and the device it was asked of.
    at: Option<(u64, u64)>,
}

const GONE: &str = "The device is no longer connected";

impl Engine {
    fn answer(&mut self, kind: &str, id: u32, error: Option<String>) {
        self.answers.push(json!({ "type": kind, "id": id, "error": error }));
    }

    /// The answers ready since last asked.
    pub fn take_answers(&mut self) -> Vec<Value> {
        std::mem::take(&mut self.answers)
    }

    fn keys_where(&self, wanted: impl Fn(&DeviceState) -> bool) -> Vec<u64> {
        self.devices.iter().filter(|d| d.stuck.is_none() && wanted(&d.state)).map(|d| d.key).collect()
    }

    pub(super) fn tell(&self, key: u64, command: Command) {
        if let Some(device) = self.devices.iter().find(|d| d.key == key) {
            let _ = device.tell.send(command);
        }
    }

    /// Sends a command to each of `keys` and answers when all have. With none, says so at once.
    fn ask(
        &mut self,
        kind: &'static str,
        id: u32,
        keys: Vec<u64>,
        none: &str,
        command: impl Fn(u64) -> Command,
    ) -> u64 {
        if keys.is_empty() {
            self.answer(kind, id, Some(none.into()));
            return 0;
        }
        self.serial += 1;
        let serial = self.serial;
        for &key in &keys {
            self.tell(key, command(serial));
        }
        let left = keys.into_iter().collect();
        self.waiting.insert(serial, Waiting { kind, id, left, error: None, disabled: None });
        serial
    }

    pub(super) fn is_removal(&self, serial: u64) -> bool {
        self.waiting.get(&serial).is_some_and(|w| w.kind == "remove")
    }

    /// One device has finished what `serial` asked of it.
    pub(super) fn done(&mut self, key: u64, serial: u64, result: Result<(), Failure>) {
        if self.switching.front().is_some_and(|s| s.at == Some((serial, key))) {
            self.switched(result);
            return;
        }
        let Some(waiting) = self.waiting.get_mut(&serial) else { return };
        if !waiting.left.remove(&key) {
            return;
        }
        if let Err(failure) = result {
            waiting.error = Some(match failure {
                Failure::Unreachable => GONE.into(),
                Failure::Error(e) => e,
            });
        }
        if !waiting.left.is_empty() {
            return;
        }
        let Some(waiting) = self.waiting.remove(&serial) else { return };
        if waiting.error.is_none() {
            if let Some(keys) = waiting.disabled {
                Arc::make_mut(&mut self.config).keyboard.disabled = Some(keys);
            }
        }
        // Told even when nothing changed, so that a refused setting does not stay on screen.
        self.reported = None;
        self.answer(waiting.kind, waiting.id, waiting.error);
    }

    /// Nothing more will come from this device.
    pub(super) fn give_up_on(&mut self, key: u64) {
        let asked: Vec<u64> = self.waiting.iter().filter(|(_, w)| w.left.contains(&key)).map(|(s, _)| *s).collect();
        for serial in asked {
            self.done(key, serial, Err(Failure::Unreachable));
        }
        if let Some((serial, at)) = self.switching.front().and_then(|s| s.at) {
            if at == key {
                self.done(key, serial, Err(Failure::Unreachable));
            }
        }
    }

    pub fn set_backlight(&mut self, id: u32, patch: BacklightPatch) {
        let keys = self.keys_where(|d| d.has_backlight);
        self.ask("backlight", id, keys, "Keyboard not connected", |serial| Command::Backlight(serial, patch.clone()));
    }

    /// The keys to switch off, asked for on screen. Kept for reconnects only once the keyboard has them.
    pub fn set_disabled(&mut self, id: u32, keys: Vec<String>) {
        let to = self.keys_where(|d| d.can_disable_keys);
        let serial = self.ask("disabled-keys", id, to, "Keyboard not connected", |serial| {
            Command::DisabledKeys(serial, keys.clone())
        });
        if let Some(waiting) = self.waiting.get_mut(&serial) {
            waiting.disabled = Some(keys);
        }
    }

    /// The F keys or the layout, asked for on screen. The keyboard keeps both itself, so nothing is saved.
    pub fn set_keyboard_option(&mut self, id: u32, standard_f_keys: Option<bool>, os_layout: Option<bool>) {
        let keys = self.keys_where(|d| !d.is_mouse());
        self.ask("keyboard-option", id, keys, "Keyboard not connected", |serial| {
            Command::KeyboardOption(serial, standard_f_keys, os_layout)
        });
    }

    /// Unpairs one device from its receiver. It is forgotten here only once the receiver has let it go.
    pub fn remove(&mut self, id: u32, unit: &str) {
        let keys = self.keys_where(|d| d.report.id == unit);
        self.ask("remove", id, keys, GONE, Command::Unpair);
    }

    pub fn reset_mouse(&mut self, id: u32, unit: &str, dpi: u16, smart_shift: SmartShift) {
        let keys = self.keys_where(|d| d.report.id == unit && d.is_mouse() && d.report.online);
        self.ask("reset-mouse", id, keys, "The mouse is not connected", |serial| {
            Command::ResetMouse(serial, dpi, smart_shift)
        });
    }

    /// Puts the cursor somewhere. The units are the platform's: see `inject::Pointer::place`.
    pub fn place_pointer(&mut self, id: u32, x: f64, y: f64) {
        let result = self.warp(x, y);
        self.answer("warp", id, result.err());
    }

    fn warp(&mut self, x: f64, y: f64) -> Result<(), String> {
        if self.pointer.is_none() {
            self.pointer = Some(inject::Pointer::create().map_err(|e| e.to_string())?);
        }
        let pointer = self.pointer.as_mut().ok_or("There is no pointer to move")?;
        pointer.place(x, y).map_err(|e| e.to_string())
    }

    /// Sends devices to other computers, in the order given (the keyboard before the mouse, so that a
    /// refusal leaves both where they are). A keyboard that cannot be reached is passed over: the mouse may
    /// still go.
    pub fn switch_hosts(&mut self, id: u32, moves: Vec<(String, u8)>) {
        self.switching.push_back(Switching { id, moves: moves.into(), moved: Vec::new(), at: None });
        if self.switching.len() == 1 {
            self.start_switch();
        }
    }

    fn start_switch(&mut self) {
        let Some(switch) = self.switching.front() else { return };
        // Nothing moves while anything is held down: it would stay down here.
        let held = switch.moves.iter().find_map(|(unit, _)| {
            let device = self.devices.iter().find(|d| &d.state.report.id == unit)?;
            let products = device.state.product_ids.iter().copied().collect();
            if device.state.is_mouse() {
                hook::button_held(&products).then_some("A mouse button is held down")
            } else {
                hook::keys_held(&products).then_some("A key is held down")
            }
        });
        if let Some(why) = held {
            return self.end_switch(Some(why.into()));
        }
        self.release_all_pressed();
        self.next_move();
    }

    fn next_move(&mut self) {
        loop {
            let Some(switch) = self.switching.front_mut() else { return };
            let Some((unit, host)) = switch.moves.front().cloned() else { return self.end_switch(None) };
            let here = self.devices.iter().find(|d| d.stuck.is_none() && d.state.report.id == unit);
            let Some(key) = here.map(|d| d.key) else {
                switch.moves.pop_front();
                continue;
            };
            self.serial += 1;
            switch.at = Some((self.serial, key));
            let serial = self.serial;
            return self.tell(key, Command::ChangeHost(serial, host));
        }
    }

    fn switched(&mut self, result: Result<(), Failure>) {
        let Some(switch) = self.switching.front_mut() else { return };
        let key = switch.at.take().map(|(_, key)| key);
        let Some((unit, _)) = switch.moves.pop_front() else { return self.end_switch(None) };
        let mouse = self.devices.iter().any(|d| Some(d.key) == key && d.state.is_mouse());
        match result {
            Ok(()) => {
                switch.moved.push(unit);
                self.next_move();
            }
            Err(Failure::Unreachable) if !mouse => self.next_move(),
            Err(Failure::Unreachable) => self.end_switch(Some("The mouse is not connected".into())),
            Err(Failure::Error(e)) => self.end_switch(Some(e)),
        }
    }

    fn end_switch(&mut self, error: Option<String>) {
        let Some(switch) = self.switching.pop_front() else { return };
        self.answers.push(json!({ "type": "switch-host", "id": switch.id, "error": error, "moved": switch.moved }));
        self.start_switch();
    }

    /// Reads the keyboards again, for what can change without telling: backlight and Easy-Switch.
    pub fn refresh(&mut self, hosts: bool) {
        for device in &self.devices {
            let _ = device.tell.send(Command::Refresh(hosts));
        }
        self.reported = None;
    }
}
