//! What the app asks for by name.

use super::*;

impl Engine {
    /// Unpairs one device from its receiver. It is forgotten here only once the receiver has let it go.
    pub fn remove(&mut self, unit: &str) -> Result<(), String> {
        let i = self.clients.iter().position(|c| c.unit_id == unit).ok_or("That device is no longer connected")?;
        self.clients[i].unpair().map_err(|e| e.to_string())?;
        let mut client = self.clients.remove(i);
        log::info!("[engine] unpaired {}", client.name);
        self.seen.remove(&client.unit_id);
        // There is nothing left to give the buttons back to.
        client.forget_diversions();
        self.last_hooks = None;
        Ok(())
    }

    /// Writes a mouse's default pointer speed and wheel behaviour, reads them back, and gives its buttons to it
    /// again. The error names what did not take.
    pub fn reset_mouse(&mut self, unit: &str, dpi: u16, smart_shift: SmartShift) -> Result<(), String> {
        let client = self
            .clients
            .iter_mut()
            .find(|c| c.unit_id == unit && c.is_mouse() && c.online)
            .ok_or("The mouse is not connected")?;
        let mut failed = Vec::new();
        if let Err(e) = client.set_dpi(dpi) {
            log::warn!("[engine] reset DPI: {e}");
        }
        if client.read_dpi() != Some(dpi) {
            failed.push("pointer speed");
        }
        if client.has_smart_shift() {
            let wanted = [smart_shift.mode, smart_shift.threshold];
            if let Err(e) = client.set_smart_shift(smart_shift.mode, smart_shift.threshold) {
                log::warn!("[engine] reset SmartShift: {e}");
            }
            if client.read_smart_shift() != Some(wanted) {
                failed.push("scroll wheel");
            }
        }
        if let Err(e) = client.set_diversion(false, false).and_then(|()| client.release_mouse()) {
            log::warn!("[engine] reset buttons: {e}");
            failed.push("buttons");
        }
        if failed.is_empty() {
            Ok(())
        } else {
            Err(format!("The mouse did not take the default {}", failed.join(", ")))
        }
    }

    /// Puts the cursor somewhere. The units are the platform's: see `inject::Pointer::place`.
    pub fn place_pointer(&mut self, x: f64, y: f64) -> Result<(), String> {
        if self.pointer.is_none() {
            self.pointer = Some(inject::Pointer::create().map_err(|e| e.to_string())?);
        }
        let pointer = self.pointer.as_mut().ok_or("There is no pointer to move")?;
        pointer.place(x, y).map_err(|e| e.to_string())
    }

    /// Sends devices to other computers, in the order given (the keyboard before the mouse, so that a
    /// refusal leaves both where they are). Returns the ones that left, and why it stopped, if it did.
    /// A keyboard that cannot be reached is passed over: the mouse may still go.
    pub fn switch_hosts(&mut self, moves: &[(String, u8)]) -> (Vec<String>, Option<String>) {
        let mut moved = Vec::new();
        // Nothing moves while anything is held down: it would stay down here.
        for (unit, _) in moves {
            let Some(client) = self.clients.iter().find(|c| &c.unit_id == unit) else { continue };
            let products = client.product_ids.iter().copied().collect();
            if client.is_mouse() && hook::button_held(&products) {
                return (moved, Some("A mouse button is held down".into()));
            }
            if !client.is_mouse() && hook::keys_held(&products) {
                return (moved, Some("A key is held down".into()));
            }
        }
        self.release_all_pressed();
        for (unit, host) in moves {
            let found = self.clients.iter_mut().find(|c| &c.unit_id == unit);
            let Some(client) = found else { continue };
            if !client.reachable_for_switch() {
                if client.is_mouse() {
                    return (moved, Some("The mouse is not connected".into()));
                }
                continue;
            }
            if let Err(e) = client.change_host(*host) {
                log::warn!("[engine] switch {}: {e}", client.name);
                return (moved, Some(e.to_string()));
            }
            moved.push(unit.clone());
        }
        (moved, None)
    }

    /// A change asked for on screen. It succeeds only if the keyboard reports it afterwards.
    pub fn set_backlight(&mut self, patch: &BacklightPatch) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| c.has_backlight()) {
            result = match client.write_backlight(patch) {
                Ok(now) => {
                    if let Some(state) = &mut client.keyboard {
                        state.backlight = Some(now);
                    }
                    Ok(())
                }
                Err(e) => {
                    log::warn!("[engine] backlight: {e}");
                    Err(e.to_string())
                }
            };
        }
        // Told even when nothing changed, so that a refused setting does not stay on screen.
        self.reported = None;
        result
    }

    /// The keys to switch off, asked for on screen. Kept for reconnects only once the keyboard has them.
    pub fn set_disabled(&mut self, keys: Vec<String>) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| c.disable_idx.is_some()) {
            result = match client.set_disabled_keys(&keys) {
                Ok(off) => {
                    if let Some(state) = &mut client.keyboard {
                        state.disabled = Some(off);
                    }
                    Ok(())
                }
                Err(e) => {
                    log::warn!("[engine] disabled keys: {e}");
                    Err(e.to_string())
                }
            };
        }
        if result.is_ok() {
            self.config.keyboard.disabled = Some(keys);
        }
        self.reported = None;
        result
    }

    /// The F keys or the layout, asked for on screen. The keyboard keeps both itself, so nothing is saved.
    pub fn set_keyboard_option(
        &mut self,
        standard_f_keys: Option<bool>,
        os_layout: Option<bool>,
    ) -> Result<(), String> {
        let mut result = Err("Keyboard not connected".to_string());
        for client in self.clients.iter_mut().filter(|c| !c.is_mouse()) {
            let fn_keys = standard_f_keys.map(|on| client.set_standard_f_keys(on)).transpose();
            let layout = os_layout.map(|on| client.set_os_layout(on)).transpose();
            if let (Some(state), Ok(now)) = (&mut client.keyboard, &fn_keys) {
                state.standard_f_keys = now.or(state.standard_f_keys);
            }
            if let (Some(state), Ok(now)) = (&mut client.keyboard, &layout) {
                state.os_layout = now.or(state.os_layout);
            }
            result = fn_keys.and(layout).map(drop).map_err(|e| {
                log::warn!("[engine] keyboard option: {e}");
                e.to_string()
            });
        }
        self.reported = None;
        result
    }

    /// Reads the keyboards again, for what can change without telling: backlight and Easy-Switch.
    pub fn refresh(&mut self, hosts: bool) {
        for client in &mut self.clients {
            client.refresh_keyboard_parts(hosts);
        }
        // A keyboard that lost power has its keys back on; give it the setting again.
        if let Some(disabled) = &self.config.keyboard.disabled {
            for client in &mut self.clients {
                let Some(state) = &client.keyboard else { continue };
                let Some(off) = &state.disabled else { continue };
                let wanted = |id: &&str| disabled.iter().any(|d| d == id);
                if state.disableable.iter().any(|id| wanted(id) != off.contains(id)) {
                    match client.set_disabled_keys(disabled) {
                        Ok(off) => {
                            if let Some(state) = &mut client.keyboard {
                                state.disabled = Some(off);
                            }
                        }
                        Err(e) => log::warn!("[engine] disabled keys: {e}"),
                    }
                }
            }
        }
        self.reported = None;
    }
}
