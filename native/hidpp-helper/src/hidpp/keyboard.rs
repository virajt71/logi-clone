//! What a keyboard can tell and be told: its backlight, its Easy-Switch channels, its serial number and
//! which of its keys can be handed to us.

use super::protocol::*;
use super::HidppClient;
use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};

pub const FEAT_HOSTS: u16 = 0x1815;
pub const FEAT_DISABLE_KEYS: u16 = 0x4521;
pub const FEAT_PLATFORMS: u16 = 0x4531;
/// The forms of the Fn swap, newest first. The first one also names the computer it is set for.
pub const FEAT_FN_HOSTS: u16 = 0x40A3;
pub const FEAT_FN_NEW: u16 = 0x40A2;
pub const FEAT_FN: u16 = 0x40A0;

/// "The computer in use now", where a feature asks which one is meant.
const THIS_HOST: u8 = 0xFF;

/// The systems a platform can be for, as bits of its descriptor.
const OS_WINDOWS: u16 = 0x0100;
const OS_LINUX: u16 = 0x0400;
const OS_MAC: u16 = 0x2000;

/// The platforms that stand for this computer's system and for a Mac, from the descriptors'
/// `[platform, descriptor, systems, ...]`. Linux takes the Windows one where there is none of its own.
pub fn layouts_of(descriptors: &[Vec<u8>], linux: bool) -> Option<(u8, u8)> {
    let find = |os: u16| {
        let fits = |d: &&Vec<u8>| d.len() >= 4 && u16::from_be_bytes([d[2], d[3]]) & os != 0;
        descriptors.iter().find(fits).map(|d| d[0])
    };
    let own = if linux { find(OS_LINUX).or_else(|| find(OS_WINDOWS)) } else { find(OS_WINDOWS) };
    Some((own?, find(OS_MAC)?))
}

/// The keys that feature can switch off, with their bits.
pub const DISABLE_KEYS: [(&str, u8); 5] =
    [("caps-lock", 0x01), ("num-lock", 0x02), ("scroll-lock", 0x04), ("insert", 0x08), ("super", 0x10)];

pub fn disable_mask(ids: &[String]) -> u8 {
    DISABLE_KEYS.iter().filter(|(id, _)| ids.iter().any(|i| i == id)).fold(0, |mask, (_, bit)| mask | bit)
}

fn disable_ids(mask: u8) -> Vec<&'static str> {
    DISABLE_KEYS.iter().filter(|(_, bit)| mask & bit != 0).map(|(id, _)| *id).collect()
}

/// Keys the MX Mechanical reports over HID++ once diverted, by the app's ids.
pub const HIDPP_KEYS: [(&str, u16); 18] = [
    ("f1", 0x00C7),
    ("f2", 0x00C8),
    ("f3", 0x00E2),
    ("f4", 0x00E3),
    ("f5", 0x0103),
    ("f6", 0x0108),
    ("f7", 0x010A),
    ("f8", 0x011C),
    ("f9", 0x00E4),
    ("f10", 0x00E5),
    ("f11", 0x00E6),
    ("f12", 0x00E7),
    ("light", 0x00E8),
    ("volume-up", 0x00E9),
    ("top1", 0x000A),
    ("top2", 0x006E),
    ("top3", 0x00D4),
    ("top4", 0x006F),
];

pub fn key_of(cid: u16) -> Option<&'static str> {
    HIDPP_KEYS.iter().find(|(_, c)| *c == cid).map(|(id, _)| *id)
}

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Backlight {
    pub on: bool,
    /// Brightness follows the light sensor.
    pub auto: bool,
    pub level: u8,
    /// How many brightness levels there are, counting from 0.
    pub levels: u8,
    /// Seconds it stays lit once the hands are gone.
    pub duration: u32,
    pub battery_saving: bool,
    pub effect: u8,
    /// The effect ids the keyboard says it has.
    pub effects: Vec<u8>,
    pub auto_supported: bool,
    pub manual_supported: bool,
    pub battery_saving_supported: bool,
}

/// A change to make; what is absent stays as the keyboard has it.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct BacklightPatch {
    pub on: Option<bool>,
    pub auto: Option<bool>,
    pub level: Option<u8>,
    pub duration: Option<u32>,
    pub battery_saving: Option<bool>,
    pub effect: Option<u8>,
}

const POWER_SAVE: u8 = 0x04;
const AUTO_SUPPORTED: u8 = 0x08;
const MANUAL_SUPPORTED: u8 = 0x20;
const MODE_AUTO: u8 = 1;
const MODE_MANUAL: u8 = 3;

/// Reads the replies of getBacklightConfig and getBacklightInfo.
pub fn parse_backlight(config: &[u8], info: &[u8]) -> Option<Backlight> {
    if config.len() < 12 || info.len() < 4 {
        return None;
    }
    let (options, supported) = (config[1], config[2]);
    let effects = u16::from_le_bytes([config[3], config[4]]);
    Some(Backlight {
        on: config[0] != 0,
        auto: (options >> 3) & 3 == MODE_AUTO,
        level: config[5],
        levels: info[0],
        duration: u32::from(u16::from_le_bytes([config[6], config[7]])) * 5,
        battery_saving: options & POWER_SAVE != 0,
        effect: info[3],
        effects: (0..16u8).filter(|bit| effects & (1 << bit) != 0).collect(),
        auto_supported: supported & AUTO_SUPPORTED != 0,
        manual_supported: supported & MANUAL_SUPPORTED != 0,
        battery_saving_supported: supported & POWER_SAVE != 0,
    })
}

/// The setBacklightConfig parameters that apply `patch` to `config`.
pub fn backlight_params(config: &[u8], patch: &BacklightPatch) -> [u8; 10] {
    let mut p = [0u8; 10];
    p[0] = patch.on.map_or(config[0], u8::from);
    let mut options = config[1];
    if let Some(save) = patch.battery_saving {
        options = (options & !POWER_SAVE) | if save { POWER_SAVE } else { 0 };
    }
    // Choosing a level means choosing it by hand.
    let auto = patch.auto.or(patch.level.map(|_| false));
    if let Some(auto) = auto {
        options = (options & !0x18) | ((if auto { MODE_AUTO } else { MODE_MANUAL }) << 3);
    }
    p[1] = options;
    p[2] = patch.effect.unwrap_or(0xFF);
    // The keyboard only takes a level in manual mode.
    p[3] = if (options >> 3) & 3 == MODE_MANUAL { patch.level.unwrap_or(config[5]) } else { 0 };
    p[4..10].copy_from_slice(&config[6..12]);
    if let Some(seconds) = patch.duration {
        // Stored in steps of five seconds, the same for hands away, hands near and on power.
        let steps = (seconds.div_ceil(5).min(u32::from(u16::MAX)) as u16).to_le_bytes();
        for at in [4, 6, 8] {
            p[at..at + 2].copy_from_slice(&steps);
        }
    }
    p
}

impl BacklightPatch {
    /// Takes in a later change: whatever it names replaces what was named before.
    pub fn merge(&mut self, later: BacklightPatch) {
        // A level chosen later means by hand, and automatic chosen later drops the level.
        if later.auto == Some(true) {
            self.level = None;
        }
        if later.level.is_some() {
            self.auto = None;
        }
        self.on = later.on.or(self.on);
        self.auto = later.auto.or(self.auto);
        self.level = later.level.or(self.level);
        self.duration = later.duration.or(self.duration);
        self.battery_saving = later.battery_saving.or(self.battery_saving);
        self.effect = later.effect.or(self.effect);
    }
}

/// What of `patch` the keyboard does not report back as done.
pub fn unapplied(patch: &BacklightPatch, now: &Backlight) -> Option<&'static str> {
    let differs = |wanted: Option<bool>, got: bool| wanted.is_some_and(|w| w != got);
    if differs(patch.on, now.on) {
        Some("on or off")
    } else if differs(patch.auto.or(patch.level.map(|_| false)), now.auto) {
        Some("automatic brightness")
    } else if patch.level.is_some_and(|l| !now.auto && l != now.level) {
        Some("brightness")
    } else if patch.duration.is_some_and(|d| d.div_ceil(5) * 5 != now.duration) {
        Some("duration")
    } else if differs(patch.battery_saving, now.battery_saving) {
        Some("battery saving")
    } else if patch.effect.is_some_and(|e| e != now.effect) {
        Some("effect")
    } else {
        None
    }
}

/// What the app shows about a keyboard. A part that could not be read is absent.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct KeyboardState {
    pub serial: Option<String>,
    pub backlight: Option<Backlight>,
    pub hosts: Option<Vec<Host>>,
    /// Ids of the keys that can be remapped on this keyboard.
    pub remappable: Vec<&'static str>,
    /// Keys this keyboard can switch off, and those it has off now.
    pub disableable: Vec<&'static str>,
    pub disabled: Option<Vec<&'static str>>,
    /// Whether F1 to F12 type themselves without Fn; absent when the keyboard does not say.
    #[serde(rename = "standardFKeys")]
    pub standard_f_keys: Option<bool>,
    /// Whether it is laid out for this computer's system rather than a Mac.
    #[serde(rename = "osLayout")]
    pub os_layout: Option<bool>,
    /// The platforms for this system and for a Mac, read once.
    #[serde(skip)]
    pub layouts: Option<(u8, u8)>,
}

/// Keys without a HID++ control, remapped by taking over the keyboard's input device.
pub const SOFTWARE_KEYS: [&str; 5] = ["insert", "home", "page-up", "end", "page-down"];

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Host {
    pub paired: bool,
    /// None when the channel is free, or when the keyboard does not give the name.
    pub name: Option<String>,
    pub connection: Option<&'static str>,
    pub active: bool,
}

fn connection(bus: u8) -> Option<&'static str> {
    match bus {
        1 => Some("Unifying"),
        2 => Some("USB"),
        3 | 4 => Some("Bluetooth"),
        5 => Some("Bolt"),
        _ => None,
    }
}

impl HidppClient {
    fn backlight_state(&self) -> Option<(Vec<u8>, Vec<u8>)> {
        let idx = self.backlight_idx?;
        let config = self.request(idx, 0, &[], 1000).ok()??;
        let info = self.request(idx, 2, &[], 1000).ok()??;
        Some((config, info))
    }

    pub fn read_backlight(&self) -> Option<Backlight> {
        let (config, info) = self.backlight_state()?;
        parse_backlight(&config, &info)
    }

    /// Writes a change and reads it back, so that success means the keyboard reports it.
    pub fn write_backlight(&self, patch: &BacklightPatch) -> Result<Backlight> {
        let idx = self.backlight_idx.ok_or_else(|| anyhow!("This keyboard has no backlight control"))?;
        let asleep = || anyhow!("The keyboard did not answer. It may be asleep: press a key on it and try again");
        let mut wrong = "setting";
        for _ in 0..2 {
            let config =
                self.request_waking(idx, 0, &[]).ok().flatten().filter(|c| c.len() >= 12).ok_or_else(asleep)?;
            let params = backlight_params(&config, patch);
            self.request(idx, 1, &params, 1000)
                .map_err(|_| asleep())?
                .ok_or_else(|| anyhow!("The keyboard refused that backlight setting"))?;
            // The stored setting is not always what is running: choosing the effect already stored can
            // leave another one lit, so the effect is also started outright.
            if let Some(effect) = patch.effect {
                if let Err(e) = self.request(idx, 3, &[effect], 1000) {
                    log::warn!("[HID++] could not start the effect: {e}");
                }
            }
            let now = self.read_backlight().ok_or_else(asleep)?;
            match unapplied(patch, &now) {
                None => return Ok(now),
                Some(what) => wrong = what,
            }
        }
        Err(anyhow!("The keyboard did not change its backlight {wrong}"))
    }

    /// The bits of the keys that can be switched off, and of those that are.
    pub fn read_disabled_keys(&self) -> Option<(u8, Option<u8>)> {
        let idx = self.disable_idx?;
        let can = *self.request(idx, 0, &[], 1000).ok()??.first()?;
        let off = self.request(idx, 1, &[], 1000).ok().flatten().and_then(|r| r.first().copied());
        Some((can, off))
    }

    /// Switches off exactly the keys in `ids` that this keyboard can, and every other one on. Returns
    /// what the keyboard then says is off.
    pub fn set_disabled_keys(&self, ids: &[String]) -> Result<Vec<&'static str>> {
        let idx = self.disable_idx.ok_or_else(|| anyhow!("This keyboard cannot disable keys"))?;
        let asleep = || anyhow!("The keyboard did not answer. It may be asleep: press a key on it and try again");
        let byte = |reply: Vec<u8>| reply.first().copied();
        // What it can switch off does not change, so it is only asked for once.
        let known = self.keyboard.as_ref().map(|k| k.disableable.iter().map(|id| id.to_string()).collect::<Vec<_>>());
        let can = match known.filter(|k| !k.is_empty()) {
            Some(known) => disable_mask(&known),
            None => self.request_waking(idx, 0, &[]).ok().flatten().and_then(byte).ok_or_else(asleep)?,
        };
        let mask = disable_mask(ids) & can;
        self.request_waking(idx, 2, &[mask])
            .map_err(|_| asleep())?
            .ok_or_else(|| anyhow!("The keyboard refused to disable those keys"))?;
        let off = self.request(idx, 1, &[], 1000).ok().flatten().and_then(byte).ok_or_else(asleep)?;
        if off != mask {
            return Err(anyhow!("The keyboard did not change which keys are disabled"));
        }
        Ok(disable_ids(off))
    }

    pub fn read_standard_f_keys(&self) -> Option<bool> {
        let (feature, idx) = self.fn_swap?;
        // Set means the printed actions come first, so standard F keys are the cleared state.
        let (params, at): (&[u8], usize) = if feature == FEAT_FN_HOSTS { (&[THIS_HOST], 1) } else { (&[], 0) };
        let reply = self.request(idx, 0, params, 1000).ok()??;
        reply.get(at).map(|state| state & 1 == 0)
    }

    pub fn set_standard_f_keys(&self, on: bool) -> Result<bool> {
        let (feature, idx) = self.fn_swap.ok_or_else(|| anyhow!("This keyboard cannot swap its F keys"))?;
        let asleep = || anyhow!("The keyboard did not answer. It may be asleep: press a key on it and try again");
        let state = u8::from(!on);
        let params: &[u8] = if feature == FEAT_FN_HOSTS { &[THIS_HOST, state] } else { &[state] };
        self.request_waking(idx, 1, params)
            .map_err(|_| asleep())?
            .ok_or_else(|| anyhow!("The keyboard refused to change its F keys"))?;
        match self.read_standard_f_keys() {
            Some(now) if now == on => Ok(now),
            Some(_) => Err(anyhow!("The keyboard did not change its F keys")),
            None => Err(asleep()),
        }
    }

    /// The platforms for this system and for a Mac, and the one in use.
    fn platform_state(&self, known: Option<(u8, u8)>) -> Option<((u8, u8), u8)> {
        let idx = self.platform_idx?;
        // getFeatureInfos: the first byte says it can be set, the fourth how many descriptors there
        // are, the seventh the platform of the computer in use.
        let info = self.request(idx, 0, &[], 1000).ok()??;
        if info.len() < 7 || info[0] & 0x02 == 0 {
            return None;
        }
        let layouts = match known {
            Some(layouts) => layouts,
            None => {
                let descriptors: Vec<_> =
                    (0..info[3].min(16)).filter_map(|n| self.request(idx, 1, &[n], 1000).ok().flatten()).collect();
                layouts_of(&descriptors, cfg!(target_os = "linux"))?
            }
        };
        Some((layouts, info[6]))
    }

    /// Lays the keyboard out for this system, or for a Mac, and reads it back.
    pub fn set_os_layout(&self, on: bool) -> Result<bool> {
        let idx = self.platform_idx.ok_or_else(|| anyhow!("This keyboard cannot change its layout"))?;
        let asleep = || anyhow!("The keyboard did not answer. It may be asleep: press a key on it and try again");
        self.request_waking(idx, 0, &[]).map_err(|_| asleep())?;
        let known = self.keyboard.as_ref().and_then(|k| k.layouts);
        let (layouts, _) = self.platform_state(known).ok_or_else(asleep)?;
        let wanted = if on { layouts.0 } else { layouts.1 };
        self.request(idx, 3, &[THIS_HOST, wanted], 1000)
            .map_err(|_| asleep())?
            .ok_or_else(|| anyhow!("The keyboard refused to change its layout"))?;
        let (_, now) = self.platform_state(Some(layouts)).ok_or_else(asleep)?;
        if now != wanted {
            return Err(anyhow!("The keyboard did not change its layout"));
        }
        Ok(on)
    }

    /// The Easy-Switch channels, in order.
    pub fn read_hosts(&self) -> Option<Vec<Host>> {
        let idx = self.hosts_idx?;
        let all = self.request(idx, 0, &[], 1000).ok()??;
        let (count, current) = (*all.get(2)?, *all.get(3)?);
        (0..count.min(6))
            .map(|channel| {
                let info = self.request(idx, 1, &[channel], 1000).ok()??;
                let paired = *info.get(1)? == 1;
                let length = usize::from(*info.get(4)?);
                Some(Host {
                    paired,
                    name: if paired { self.read_host_name(idx, channel, length) } else { None },
                    connection: paired.then(|| connection(info[2])).flatten(),
                    active: channel == current,
                })
            })
            .collect()
    }

    fn read_host_name(&self, idx: u8, channel: u8, length: usize) -> Option<String> {
        let mut name = Vec::new();
        while name.len() < length {
            let part = self.request(idx, 3, &[channel, name.len() as u8], 1000).ok()??;
            let part = part.get(2..)?;
            let take = part.len().min(length - name.len());
            if take == 0 {
                return None;
            }
            name.extend_from_slice(&part[..take]);
        }
        String::from_utf8(name).ok().map(|n| n.trim_end_matches('\0').to_string()).filter(|n| !n.is_empty())
    }

    /// Reads the keyboard's state again, keeping what was known where a read fails.
    pub fn refresh_keyboard(&mut self) {
        self.refresh_keyboard_parts(true);
    }

    /// The channels take a dozen requests, so they are only asked for again where they are wanted.
    pub fn refresh_keyboard_parts(&mut self, hosts_wanted: bool) {
        if self.is_mouse() {
            return;
        }
        let old = self.keyboard.take().unwrap_or_default();
        // One that does not answer is asleep: asking it more would only hold up the mouse.
        let backlight = self.read_backlight();
        let awake = backlight.is_some() || self.backlight_idx.is_none();
        let hosts = if awake && (hosts_wanted || old.hosts.is_none()) { self.read_hosts() } else { None };
        let keys = if self.disable_idx.is_some() && (backlight.is_some() || self.backlight_idx.is_none()) {
            self.read_disabled_keys()
        } else {
            None
        };
        let fn_keys = if awake { self.read_standard_f_keys() } else { None };
        let platform = if awake { self.platform_state(old.layouts) } else { None };
        self.keyboard = Some(KeyboardState {
            standard_f_keys: fn_keys.or(old.standard_f_keys),
            os_layout: platform.map(|((own, _), now)| now == own).or(old.os_layout),
            layouts: platform.map(|(layouts, _)| layouts).or(old.layouts),
            disableable: keys.map_or(old.disableable, |(can, _)| disable_ids(can)),
            disabled: keys.and_then(|(_, off)| off).map(disable_ids).or(old.disabled),
            serial: old.serial.or_else(|| self.read_serial()),
            backlight: backlight.or(old.backlight),
            hosts: hosts.or(old.hosts),
            remappable: HIDPP_KEYS
                .iter()
                .filter(|(_, cid)| self.divertible.contains(cid))
                .map(|(id, _)| *id)
                .chain(SOFTWARE_KEYS)
                .collect(),
        });
    }

    /// DeviceInformation's serial number, when the device has one.
    pub fn read_serial(&self) -> Option<String> {
        let idx = self.find_feature(FEAT_DEVICE_INFO).ok()??;
        let info = self.request(idx, 0, &[], 1000).ok()??;
        if info.get(14)? & 1 == 0 {
            return None;
        }
        let reply = self.request(idx, 2, &[], 1000).ok()??;
        let serial = String::from_utf8(reply.get(..12)?.to_vec()).ok()?;
        let serial = serial.trim_matches(['\0', ' ']);
        (!serial.is_empty() && serial.chars().all(|c| c.is_ascii_graphic())).then(|| serial.to_string())
    }

    /// The controls of ReprogControlsV4 that can be diverted to us.
    pub fn read_divertible(&self) -> Result<Vec<u16>> {
        const DIVERTABLE: u8 = 0x20;
        let Some(idx) = self.reprog_idx else { return Ok(Vec::new()) };
        let Some(count) = self.request(idx, 0, &[], 1000)?.and_then(|r| r.first().copied()) else {
            return Ok(Vec::new());
        };
        let mut cids = Vec::new();
        for n in 0..count {
            if let Some(info) = self.request(idx, 1, &[n], 1000)? {
                if info.len() > 4 && info[4] & DIVERTABLE != 0 {
                    cids.push(u16::from_be_bytes([info[0], info[1]]));
                }
            }
        }
        Ok(cids)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// As the MX Mechanical answered.
    const CONFIG: [u8; 12] = [1, 0x0D, 0x3D, 0x7F, 0x00, 2, 6, 0, 6, 0, 6, 0];
    const INFO: [u8; 4] = [8, 2, 2, 1];

    #[test]
    fn reads_the_backlight() {
        let b = parse_backlight(&CONFIG, &INFO).unwrap();
        assert!(b.on && b.auto && b.battery_saving && b.auto_supported && b.manual_supported);
        assert_eq!((b.level, b.levels, b.duration, b.effect), (2, 8, 30, 1));
        assert_eq!(b.effects, [0, 1, 2, 3, 4, 5, 6]);
    }

    #[test]
    fn changes_only_what_is_asked() {
        assert_eq!(backlight_params(&CONFIG, &BacklightPatch::default()), [1, 0x0D, 0xFF, 0, 6, 0, 6, 0, 6, 0]);
        let patch =
            BacklightPatch { effect: Some(6), battery_saving: Some(false), duration: Some(1800), ..Default::default() };
        assert_eq!(backlight_params(&CONFIG, &patch), [1, 0x09, 6, 0, 0x68, 1, 0x68, 1, 0x68, 1]);
        let manual = BacklightPatch { level: Some(5), ..Default::default() };
        assert_eq!(backlight_params(&CONFIG, &manual)[..4], [1, 0x1D, 0xFF, 5]);
        let off = BacklightPatch { on: Some(false), ..Default::default() };
        assert_eq!(backlight_params(&CONFIG, &off)[0], 0);
    }

    #[test]
    fn notices_a_setting_that_did_not_take() {
        let now = parse_backlight(&CONFIG, &INFO).unwrap();
        let ask = |patch: BacklightPatch| unapplied(&patch, &now);
        assert_eq!(ask(BacklightPatch { effect: Some(1), duration: Some(28), ..Default::default() }), None);
        assert_eq!(ask(BacklightPatch { effect: Some(0), ..Default::default() }), Some("effect"));
        assert_eq!(ask(BacklightPatch { level: Some(5), ..Default::default() }), Some("automatic brightness"));
    }

    #[test]
    fn the_later_of_two_changes_wins() {
        let mut patch = BacklightPatch { effect: Some(5), level: Some(3), ..Default::default() };
        patch.merge(BacklightPatch { effect: Some(0), auto: Some(true), ..Default::default() });
        assert_eq!(patch, BacklightPatch { effect: Some(0), auto: Some(true), ..Default::default() });
    }

    #[test]
    fn packs_the_keys_to_disable() {
        let ids = ["insert".to_string(), "caps-lock".to_string(), "f1".to_string()];
        assert_eq!(disable_mask(&ids), 0x09);
        assert_eq!(disable_ids(0x12), ["num-lock", "super"]);
    }

    #[test]
    fn picks_the_platforms_for_this_system_and_a_mac() {
        // The first two are as the MX Mechanical lists them; it has no Linux platform.
        let windows = vec![0, 0, 0x01, 0x00];
        let mac = vec![1, 1, 0x20, 0x00];
        let linux = vec![2, 2, 0x04, 0x00];
        let all = [windows.clone(), mac.clone(), linux];
        assert_eq!(layouts_of(&all, true), Some((2, 1)));
        assert_eq!(layouts_of(&all, false), Some((0, 1)));
        assert_eq!(layouts_of(&[windows.clone(), mac], true), Some((0, 1)));
        assert_eq!(layouts_of(&[windows], true), None);
    }

    #[test]
    fn knows_the_keys_by_control_id() {
        assert_eq!(key_of(0x00C7), Some("f1"));
        assert_eq!(key_of(0x00C3), None);
    }
}
