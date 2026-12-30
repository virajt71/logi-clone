//! Takes over input devices while something on them is remapped.

use super::*;

impl Engine {
    pub(super) fn manage_hooks(&mut self) {
        // Cleared when the settings or the devices change, which asks for a fresh look.
        let asked = self.last_hooks.replace(Instant::now()).is_none();
        // Listing opens every input device, so it is done only when something could have changed.
        let stamp = hook::nodes_stamp();
        if !asked && stamp.is_some() && self.hooked == stamp && self.hooks.iter().all(Hook::is_running) {
            return;
        }
        self.hooked = None;
        let mut complete = true;
        let mut wanted = Vec::new();
        for (rules, mouse) in [(&self.rules, true), (&self.key_rules, false)] {
            let needed = rules.lock().unwrap_or_else(std::sync::PoisonError::into_inner).needs_grab();
            let products: HashSet<u16> = self
                .devices
                .iter()
                .filter(|d| d.state.is_mouse() == mouse)
                .flat_map(|d| d.state.product_ids.iter().copied())
                .collect();
            if needed && !products.is_empty() {
                let paths = if mouse { hook::mice(&products) } else { hook::keyboards(&products) };
                complete &= !paths.is_empty();
                wanted.extend(paths.into_iter().map(|path| (path, rules.clone())));
            }
        }
        self.hooks.retain(|h| h.is_running() && wanted.iter().any(|(path, _)| *path == h.path));
        for (path, rules) in wanted {
            if self.hooks.iter().any(|h| h.path == path) {
                continue;
            }
            let Some(out) = self.output() else { return };
            match Hook::start(path.clone(), rules, out, self.events.clone()) {
                Ok(h) => {
                    log::info!("[engine] remapping {}", h.path);
                    self.refused.remove(&path);
                    self.hooks.push(h);
                }
                Err(e) => {
                    complete = false;
                    // The time it was first refused is kept.
                    let first = !self.refused.contains_key(&path);
                    self.refused.entry(path.clone()).or_insert_with(Instant::now);
                    if first {
                        log::warn!("[engine] {path} not remapped, will keep trying: {e:#}");
                    }
                }
            }
        }
        // Anything missing is looked for again next time.
        if complete {
            self.hooked = stamp;
        }
    }

    pub(super) fn output(&mut self) -> Option<inject::Output> {
        if self.output.is_none() {
            match inject::create() {
                Ok(out) => {
                    self.output = Some(out);
                    self.no_output = false;
                    // Give the desktop a moment to notice the new device before it is used.
                    std::thread::sleep(Duration::from_millis(200));
                }
                Err(e) => {
                    self.no_output = true;
                    log::warn!("[engine] no virtual input device (/dev/uinput): {e}");
                }
            }
        }
        self.output.clone()
    }
}
