//! Finds devices and receivers, on a thread of its own.

use super::*;
use crate::hidpp::cache;

/// Probes every node for devices that are not open yet, separate receivers at the same time, and
/// hands each device over as it answers. Returns the nodes there are, or nothing if they cannot be listed.
pub(super) fn find(
    api: &mut hidapi::HidApi,
    open: &Open,
    known: &Known,
    found: impl Fn(HidppClient) + Sync,
) -> Option<HashSet<String>> {
    if let Err(e) = api.refresh_devices() {
        log::warn!("[engine] could not list devices: {e}");
        return None;
    }
    let mut interfaces: HashMap<String, Vec<hidapi::DeviceInfo>> = HashMap::new();
    let mut listed = HashSet::new();
    for info in device::hidpp_nodes(api) {
        listed.insert(info.path().to_string_lossy().into_owned());
        interfaces.entry(device::interface_of(&info)).or_default().push(info);
    }
    let found = &found;
    std::thread::scope(|scope| {
        for nodes in interfaces.values() {
            scope.spawn(move || {
                let api = match hidapi::HidApi::new() {
                    Ok(api) => api,
                    Err(e) => return log::warn!("[engine] could not open hidapi: {e}"),
                };
                for info in nodes {
                    let path = info.path().to_string_lossy();
                    let skip: Vec<u8> = open.iter().filter(|(p, _)| *p == path).map(|(_, slot)| *slot).collect();
                    let lock = || known.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
                    let before = lock().clone();
                    device::open_node(&api, info, &skip, &before, |mut client| {
                        crate::timing::mark(format_args!("features read: {}", client.name));
                        // A device known from before is shown first and asked the rest afterwards.
                        if !client.restored {
                            client.battery = client.read_battery();
                            client.refresh_keyboard();
                        }
                        crate::timing::mark(format_args!("state read: {}", client.name));
                        if let Some(profile) = client.profile() {
                            lock().insert(cache::key(info.product_id(), client.dev_idx), profile);
                        }
                        found(client);
                    });
                }
            });
        }
    });
    Some(listed)
}

/// Scanning can wait seconds on a sleeping device, so it has a thread of its own.
pub(super) fn scanner(events: Sender<Message>) -> anyhow::Result<Sender<Open>> {
    let mut api = hidapi::HidApi::new()?;
    let (ask, asked) = channel::<Open>();
    std::thread::Builder::new().name("scan".into()).spawn(move || {
        let (file, stamp) = (cache::path(), cache::stamp());
        let known = Known::new(file.as_deref().map(|f| cache::load(f, &stamp)).unwrap_or_default());
        let mut saved = String::new();
        for open in asked {
            crate::timing::mark("scan started");
            let listed = find(&mut api, &open, &known, |client| {
                let _ = events.send(Message::Found(Box::new(client)));
            });
            crate::timing::mark("scan finished");
            if let Some(file) = &file {
                let now = known.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
                // Keyboard state is not written, so only a device newly read changes what would be.
                let mut ids: Vec<String> = now.keys().cloned().collect();
                ids.sort();
                let fingerprint = serde_json::to_string(&ids.iter().map(|k| &now[k]).collect::<Vec<_>>());
                let fingerprint = fingerprint.unwrap_or_default();
                if fingerprint != saved {
                    match cache::save(file, &stamp, &now) {
                        Ok(()) => saved = fingerprint,
                        Err(e) => log::warn!("[engine] could not remember the devices: {e}"),
                    }
                }
            }
            if events.send(Message::Scanned(listed)).is_err() {
                break;
            }
        }
    })?;
    Ok(ask)
}

/// Whether to scan again, going by how long ago the last scan began and ended, and whether a device is away.
pub(super) fn scan_due(running: Duration, began: Option<Duration>, ended: Option<Duration>, away: bool) -> bool {
    match began {
        None => true,
        Some(_) if away => ended.is_some_and(|t| t >= AWAY_EVERY),
        Some(_) if running < STARTING => ended.is_some_and(|t| t >= STARTING_PAUSE),
        Some(began) => began >= SCAN_EVERY,
    }
}

pub(super) const SCAN_EVERY: Duration = Duration::from_secs(10);

/// Just after launch a device may still be asleep or coming up, so a scan is followed by another much sooner.
pub(super) const STARTING: Duration = Duration::from_secs(30);

pub(super) const STARTING_PAUSE: Duration = Duration::from_secs(1);

/// The device slots already open, which a scan leaves alone.
pub(super) type Open = Vec<(String, u8)>;

/// What was read of the devices found before, by `cache::key`; kept in a file between starts.
pub(super) type Known = Mutex<HashMap<String, device::Profile>>;

/// Windows says nothing when a Bluetooth device comes back from another computer, so one that is away is
/// looked for this often.
pub(super) const AWAY_EVERY: Duration = Duration::from_secs(1);

/// Every device there is now, read once. Used by `--probe`, which writes nothing.
pub fn probe() -> anyhow::Result<Vec<serde_json::Value>> {
    let found = Mutex::new(Vec::new());
    find(&mut hidapi::HidApi::new()?, &Vec::new(), &Known::default(), |client| {
        found.lock().unwrap_or_else(std::sync::PoisonError::into_inner).push(client);
    });
    let found = found.into_inner().unwrap_or_else(std::sync::PoisonError::into_inner);
    Ok(found
        .iter()
        .map(|c| {
            serde_json::json!({
                "name": c.name,
                "slot": c.dev_idx,
                "node": c.path,
                "productIds": c.product_ids.iter().map(|p| format!("{p:04x}")).collect::<Vec<_>>(),
                "kind": if c.is_mouse() { "mouse" } else { "keyboard" },
                "battery": c.battery,
                "host": c.host,
                "dpi": c.read_dpi(),
                "smartShift": c.read_smart_shift(),
                "keyboard": c.keyboard,
            })
        })
        .collect())
}

impl Engine {
    /// Takes in what a scan found. Devices are matched by unit id (or node+slot if unread), as one can be reached through two nodes.
    pub fn add(&mut self, client: HidppClient) {
        let state = DeviceState::of(&client);
        let mut reopen = None;
        if let Some(i) = self.devices.iter().position(|d| same_device(&d.state, &state)) {
            if self.devices[i].state.report.online {
                return;
            }
            // It has come back another way, by Bluetooth, say, while its receiver still lists it.
            let old = self.devices.remove(i);
            // One that was stuck keeps its growing wait until the new handle hears something.
            reopen = old.stuck;
            let _ = old.tell.send(Command::Abandon);
            self.give_up_on(old.key);
        }
        log::info!("[engine] found {} (slot {})", client.name, client.dev_idx);
        log::debug!(
            "[engine] wheel {:?}, thumb wheel {:?}, divertible {:04x?}",
            client.wheel_idx,
            client.thumb_idx,
            client.divertible
        );
        if !client.unit_id.is_empty() {
            self.seen.insert(client.unit_id.clone());
        }
        let Some(done) = self.done_tx.clone() else { return };
        self.next_key += 1;
        let key = self.next_key;
        crate::timing::mark(format_args!("ready: {}", client.name));
        match worker::spawn(key, client, self.config.clone(), self.events.clone(), done) {
            Ok(tell) => self.devices.push(Handle { key, tell, state, stuck: None, reopen }),
            Err(e) => log::warn!("[engine] cannot start a thread for a device: {e}"),
        }
        self.last_hooks = None;
    }

    /// Takes a device out of the list, letting go of whatever it was holding down.
    pub(super) fn forget(&mut self, key: u64) {
        let Some(i) = self.devices.iter().position(|d| d.key == key) else { return };
        let had_mouse = self.devices.iter().any(|d| d.state.is_mouse());
        let had_keyboard = self.devices.iter().any(|d| !d.state.is_mouse());
        self.devices.remove(i);
        self.give_up_on(key);
        self.last_hooks = None;
        let has_mouse = self.devices.iter().any(|d| d.state.is_mouse());
        let has_keyboard = self.devices.iter().any(|d| !d.state.is_mouse());
        self.release_lost(had_mouse && !has_mouse, had_keyboard && !has_keyboard);
    }

    /// A device given up on has no thread to notice its node going, so it is looked for here: Linux names a
    /// node by a file, and elsewhere the last scan says which are left.
    pub(super) fn drop_vanished(&mut self) {
        let listed = self.listed.as_ref();
        let there = |path: &str| {
            if cfg!(target_os = "linux") {
                std::path::Path::new(path).exists()
            } else {
                listed.is_none_or(|nodes| nodes.contains(path))
            }
        };
        let gone: Vec<u64> =
            self.devices.iter().filter(|d| d.stuck.is_some() && !there(&d.state.path)).map(|d| d.key).collect();
        for key in gone {
            self.forget(key);
        }
    }

    /// The slots a scan is to leave alone: all but those due to be opened again.
    pub(super) fn open_slots(&mut self) -> Open {
        let now = Instant::now();
        self.devices
            .iter_mut()
            .filter_map(|d| {
                let again = d.stuck.as_mut().is_some_and(|reopen| reopen.due(now));
                (!again).then(|| (d.state.path.clone(), d.state.dev_idx))
            })
            .collect()
    }

    pub fn scan_finished(&mut self, listed: Option<HashSet<String>>) {
        self.listed = listed;
        self.scanning = false;
        self.scan_ended = Some(Instant::now());
    }

    /// Looks closely for a while, as after launch: a device may just have been paired or connected.
    pub fn rescan_soon(&mut self) {
        self.started = Instant::now();
        self.scan_ended = self.scan_ended.and_then(|t| t.checked_sub(STARTING_PAUSE));
    }

    /// The receivers plugged in, when they differ from the last ones returned.
    pub fn changed_receivers(&mut self) -> Option<Vec<Receiver>> {
        if self.last_receivers.is_some_and(|t| t.elapsed() < RECEIVERS_EVERY) {
            return None;
        }
        self.last_receivers = Some(Instant::now());
        let now = pairing::receivers();
        if self.receivers.as_ref() == Some(&now) {
            return None;
        }
        self.receivers = Some(now.clone());
        self.listen(&now);
        self.rescan_soon();
        Some(now)
    }

    pub(super) fn listen(&mut self, receivers: &[Receiver]) {
        self.listeners.clear();
        let Ok(api) = hidapi::HidApi::new() else { return };
        for receiver in receivers.iter().filter(|r| r.accessible) {
            self.last_hooks = None;
            match Listener::open(&api, &receiver.id) {
                Ok(listener) => self.listeners.push(listener),
                Err(e) => log::warn!("[engine] cannot listen to {}: {e}", receiver.id),
            }
        }
    }

    /// Whether there is nothing at all, or a device found before cannot be reached now.
    pub(super) fn device_away(&self) -> bool {
        self.devices.is_empty()
            || self
                .seen
                .iter()
                .any(|unit| !self.devices.iter().any(|d| d.state.report.online && &d.state.report.id == unit))
    }
}
