use super::mouse::{FEAT_HIRES_WHEEL, FEAT_THUMBWHEEL};
use super::protocol::*;
use super::receiver::RECEIVERS;
use super::HidppClient;
use anyhow::Result;
use hidapi::{DeviceInfo, HidApi};
use std::ffi::CStr;

#[cfg(target_os = "linux")]
mod nodes {
    use super::*;

    /// Whether this node is one the kernel added under a receiver for a paired device.
    pub fn behind_a_receiver(info: &DeviceInfo) -> bool {
        hid_names(&sysfs_of(info)) > 1
    }

    /// The hidraw nodes worth asking: Logitech vendor pages and receivers, without the ones known never to answer.
    pub fn hidpp_nodes(api: &HidApi) -> Vec<DeviceInfo> {
        let mut nodes: Vec<DeviceInfo> = api
            .device_list()
            .filter(|d| d.vendor_id() == LOGI_VID && (d.usage_page() >= 0xFF00 || is_receiver(d)))
            .cloned()
            .collect();
        // hidapi lists a node once per usage.
        nodes.sort_by(|a, b| a.path().cmp(b.path()));
        let facts: Vec<Node> = nodes
            .chunk_by(|a, b| a.path() == b.path())
            .map(|usages| Node {
                receiver: is_receiver(&usages[0]),
                vendor: usages.iter().any(|u| u.usage_page() >= 0xFF00),
                sysfs: sysfs_of(&usages[0]),
            })
            .collect();
        nodes.dedup_by(|a, b| a.path() == b.path());
        let mut keep = worth_asking(&facts).into_iter();
        nodes.retain(|_| keep.next() == Some(true));
        nodes
    }

    pub(super) struct Node {
        pub(super) receiver: bool,
        pub(super) vendor: bool,
        /// Where the node's HID device sits in sysfs.
        pub(super) sysfs: String,
    }

    /// Which nodes to probe. A receiver answers on one of its USB interfaces only, the one with a vendor page,
    /// and the node the kernel adds under it for a paired device stays silent: that device is reached through
    /// the receiver. Each silent slot costs a timeout, so these are left out.
    pub(super) fn worth_asking(nodes: &[Node]) -> Vec<bool> {
        nodes
            .iter()
            .map(|node| {
                let behind_receiver = hid_names(&node.sysfs) > 1
                    && nodes.iter().any(|r| r.receiver && interface(&r.sysfs) == interface(&node.sysfs));
                // An interface of the receiver that has no vendor page, where another one has.
                let other_interface = node.receiver
                    && !node.vendor
                    && nodes.iter().any(|r| r.receiver && r.vendor && usb_device(&r.sysfs) == usb_device(&node.sysfs));
                !behind_receiver && !other_interface
            })
            .collect()
    }

    fn sysfs_of(info: &DeviceInfo) -> String {
        let path = info.path().to_string_lossy();
        let node = path.rsplit('/').next().unwrap_or_default();
        match std::fs::canonicalize(format!("/sys/class/hidraw/{node}/device")) {
            Ok(real) => real.to_string_lossy().into_owned(),
            Err(_) => path.into_owned(),
        }
    }

    /// The part of a sysfs path above its HID devices.
    fn interface(sysfs: &str) -> String {
        sysfs.split('/').take_while(|p| !is_hid_name(p)).collect::<Vec<_>>().join("/")
    }

    fn usb_device(sysfs: &str) -> String {
        let interface = interface(sysfs);
        interface.rsplit_once('/').map(|(device, _)| device.to_string()).unwrap_or(interface)
    }

    fn hid_names(sysfs: &str) -> usize {
        sysfs.split('/').filter(|p| is_hid_name(p)).count()
    }

    /// The USB interface a node hangs off. A Unifying receiver and the node it adds for a paired device share
    /// one, so these lead to the same hardware and are not to be probed at once.
    pub fn interface_of(info: &DeviceInfo) -> String {
        interface(&sysfs_of(info))
    }

    /// HID devices are named bus:vendor:product.n (hex fields); the first in a path sits right under the interface.
    pub(super) fn is_hid_name(part: &str) -> bool {
        let mut sections = part.split(':');
        let (Some(bus), Some(vid), Some(rest), None) =
            (sections.next(), sections.next(), sections.next(), sections.next())
        else {
            return false;
        };
        let Some((pid, inst)) = rest.split_once('.') else { return false };
        let is_hex = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_hexdigit());
        bus.len() == 4 && is_hex(bus) && vid.len() == 4 && is_hex(vid) && pid.len() == 4 && is_hex(pid) && is_hex(inst)
    }
}

#[cfg(windows)]
mod nodes {
    use super::*;

    /// Windows adds no node under a receiver for a paired device.
    pub fn behind_a_receiver(_: &DeviceInfo) -> bool {
        false
    }

    /// The collections that take long HID++ reports: USB receivers and devices, and Bluetooth devices.
    pub fn hidpp_nodes(api: &HidApi) -> Vec<DeviceInfo> {
        api.device_list()
            .filter(|d| {
                d.vendor_id() == LOGI_VID && matches!((d.usage_page(), d.usage()), (0xFF00, 2) | (0xFF43, 0x0202))
            })
            .cloned()
            .collect()
    }

    /// Nodes that lead to the same hardware, and are not to be probed at once.
    pub fn interface_of(info: &DeviceInfo) -> String {
        crate::transport::collection_group(&info.path().to_string_lossy())
    }
}

#[cfg(target_os = "macos")]
mod nodes {
    use super::*;

    /// macOS adds no node under a receiver for a paired device.
    pub fn behind_a_receiver(_: &DeviceInfo) -> bool {
        false
    }

    /// Which entries to ask: those of a vendor page HID++ travels on, once for each path.
    fn worth_asking<'a>(entries: impl IntoIterator<Item = (&'a [u8], u16)>) -> Vec<bool> {
        let mut seen = std::collections::HashSet::new();
        entries.into_iter().map(|(path, page)| matches!(page, 0xFF00 | 0xFF43) && seen.insert(path)).collect()
    }

    pub fn hidpp_nodes(api: &HidApi) -> Vec<DeviceInfo> {
        let nodes: Vec<&DeviceInfo> = api.device_list().filter(|d| d.vendor_id() == LOGI_VID).collect();
        let mut keep = worth_asking(nodes.iter().map(|d| (d.path().to_bytes(), d.usage_page()))).into_iter();
        nodes.into_iter().filter(|_| keep.next() == Some(true)).cloned().collect()
    }

    /// Nodes that lead to the same hardware, and are not to be probed at once.
    pub fn interface_of(info: &DeviceInfo) -> String {
        info.path().to_string_lossy().into_owned()
    }

    #[cfg(test)]
    mod tests {
        #[test]
        fn each_vendor_path_is_asked_once() {
            let entries: [(&[u8], u16); 5] =
                [(b"a", 0x0001), (b"a", 0xFF00), (b"a", 0xFF00), (b"b", 0xFF43), (b"c", 0x000C)];
            assert_eq!(super::worth_asking(entries), [false, true, false, true, false]);
        }
    }
}

pub use nodes::{behind_a_receiver, hidpp_nodes, interface_of};

fn is_receiver(info: &DeviceInfo) -> bool {
    RECEIVERS.contains(&info.product_id())
}

/// What was read from a device, to know it by when it is seen again. Reading it all takes dozens of requests,
/// which over a receiver or Bluetooth is a second or more.
#[derive(Clone, serde::Serialize, serde::Deserialize)]
pub struct Profile {
    device_info_idx: Option<u8>,
    reprog_idx: Option<u8>,
    dpi_idx: Option<u8>,
    smart_shift_idx: Option<u8>,
    smart_shift_enhanced: bool,
    wheel_idx: Option<u8>,
    thumb_idx: Option<u8>,
    backlight_idx: Option<u8>,
    battery_idx: Option<u8>,
    battery_legacy_idx: Option<u8>,
    battery_voltage_idx: Option<u8>,
    wireless_idx: Option<u8>,
    hosts_idx: Option<u8>,
    change_host_idx: Option<u8>,
    disable_idx: Option<u8>,
    fn_swap: Option<(u16, u8)>,
    platform_idx: Option<u8>,
    divertible: Vec<u16>,
    name: String,
    unit_id: String,
    product_ids: Vec<u16>,
    /// Not saved to disk: it changes, and is read again as soon as the device is shown.
    #[serde(skip)]
    keyboard: Option<super::keyboard::KeyboardState>,
}

impl Profile {
    /// No two features share a place.
    pub fn distinct(&self) -> bool {
        twice([
            self.reprog_idx,
            self.dpi_idx,
            self.smart_shift_idx,
            self.backlight_idx,
            self.battery_idx,
            self.battery_legacy_idx,
            self.battery_voltage_idx,
            self.wireless_idx,
            self.wheel_idx,
            self.thumb_idx,
            self.hosts_idx,
            self.disable_idx,
            self.fn_swap.map(|(_, idx)| idx),
            self.platform_idx,
            self.change_host_idx,
            self.device_info_idx,
        ])
        .is_none()
    }
}

/// The first place named a second time.
fn twice(places: [Option<u8>; 16]) -> Option<u8> {
    let mut seen = std::collections::HashSet::new();
    places.into_iter().flatten().find(|&idx| !seen.insert(idx))
}

/// Every device answering behind one node: the node itself (direct or Bluetooth) or a receiver's paired slots.
/// Each is handed over as soon as it is known, as a silent slot takes a while to give up on.
/// `known` holds what was read of devices before, by `cache::key`.
pub fn open_node(
    api: &HidApi,
    info: &DeviceInfo,
    skip: &[u8],
    known: &std::collections::HashMap<String, Profile>,
    mut found: impl FnMut(HidppClient),
) {
    let path: &CStr = info.path();
    // Slot 0xFF of a receiver is the receiver itself, which has nothing to offer and may not even say so.
    let own: &[u8] = if is_receiver(info) { &[] } else { &[0xFF] };
    for &dev_idx in own.iter().chain(&[1, 2, 3, 4, 5, 6]) {
        if skip.contains(&dev_idx) {
            if dev_idx == 0xFF {
                break;
            }
            continue;
        }
        let Ok(dev) = crate::transport::open(api, path) else { break };
        let mut client = HidppClient::new(crate::hidpp::port::open(dev), dev_idx, info);
        if let Some(known) = known.get(&super::cache::key(info.product_id(), dev_idx)) {
            match client.restore(known) {
                Ok(true) => {
                    found(client);
                    break;
                }
                // Something else is on the node now: read it from the start.
                Ok(false) => {}
                Err(e) => {
                    log::debug!("[HID++] slot {dev_idx} on {path:?} not back yet: {e}");
                    // A node of its own has no other slot to try.
                    if dev_idx == 0xFF {
                        break;
                    }
                    continue;
                }
            }
        }
        // A device that stops answering part way is left for the next scan rather than half known.
        let usable = client.probe().unwrap_or_else(|e| {
            log::debug!("[HID++] slot {dev_idx} on {path:?} skipped: {e}");
            false
        });
        if usable {
            found(client);
            if dev_idx == 0xFF {
                break;
            }
        }
    }
}

impl HidppClient {
    /// What to remember of a device. None for one that could not be told from another later.
    pub fn profile(&self) -> Option<Profile> {
        (self.device_info_idx.is_some() && !self.unit_id.is_empty()).then(|| Profile {
            device_info_idx: self.device_info_idx,
            reprog_idx: self.reprog_idx,
            dpi_idx: self.dpi_idx,
            smart_shift_idx: self.smart_shift_idx,
            smart_shift_enhanced: self.smart_shift_enhanced,
            wheel_idx: self.wheel_idx,
            thumb_idx: self.thumb_idx,
            backlight_idx: self.backlight_idx,
            battery_idx: self.battery_idx,
            battery_legacy_idx: self.battery_legacy_idx,
            battery_voltage_idx: self.battery_voltage_idx,
            wireless_idx: self.wireless_idx,
            hosts_idx: self.hosts_idx,
            change_host_idx: self.change_host_idx,
            disable_idx: self.disable_idx,
            fn_swap: self.fn_swap,
            platform_idx: self.platform_idx,
            divertible: self.divertible.clone(),
            name: self.name.clone(),
            unit_id: self.unit_id.clone(),
            product_ids: self.product_ids.clone(),
            keyboard: self.keyboard.clone(),
        })
    }

    /// Takes a device back from its profile once it answers as it did. False when it answers otherwise.
    pub(crate) fn restore(&mut self, known: &Profile) -> Result<bool> {
        if self.find_feature_waking(FEAT_REPROG_V4)? != known.reprog_idx {
            return Ok(false);
        }
        // The same model, or another of it, may sit where this one was.
        let Some(idx) = known.device_info_idx else { return Ok(false) };
        if self.request(idx, 0, &[], 1000)?.and_then(|info| unit_of(&info)) != Some(known.unit_id.clone()) {
            return Ok(false);
        }
        self.device_info_idx = Some(idx);
        let known = known.clone();
        self.reprog_idx = known.reprog_idx;
        self.dpi_idx = known.dpi_idx;
        self.smart_shift_idx = known.smart_shift_idx;
        self.smart_shift_enhanced = known.smart_shift_enhanced;
        self.wheel_idx = known.wheel_idx;
        self.thumb_idx = known.thumb_idx;
        self.backlight_idx = known.backlight_idx;
        self.battery_idx = known.battery_idx;
        self.battery_legacy_idx = known.battery_legacy_idx;
        self.battery_voltage_idx = known.battery_voltage_idx;
        self.wireless_idx = known.wireless_idx;
        self.hosts_idx = known.hosts_idx;
        self.change_host_idx = known.change_host_idx;
        self.disable_idx = known.disable_idx;
        self.fn_swap = known.fn_swap;
        self.platform_idx = known.platform_idx;
        self.divertible = known.divertible;
        self.name = known.name;
        self.unit_id = known.unit_id;
        self.product_ids = known.product_ids;
        self.keyboard = known.keyboard;
        self.restored = true;
        self.host = self.read_host()?;
        Ok(true)
    }

    /// Reads which features this slot has. False when nothing usable answers. Writes nothing.
    pub(crate) fn probe(&mut self) -> Result<bool> {
        self.reprog_idx = self.find_feature_waking(FEAT_REPROG_V4)?;
        if self.reprog_idx.is_none() {
            return Ok(false);
        }
        self.dpi_idx = self.find_feature(FEAT_ADJ_DPI)?;
        self.smart_shift_idx = self.find_feature(FEAT_SMART_SHIFT_ENHANCED)?;
        self.smart_shift_enhanced = self.smart_shift_idx.is_some();
        if !self.smart_shift_enhanced {
            self.smart_shift_idx = self.find_feature(FEAT_SMART_SHIFT)?;
        }
        self.backlight_idx = self.find_feature(FEAT_BACKLIGHT2)?;
        self.battery_idx = self.find_feature(FEAT_UNIFIED_BATTERY)?;
        if self.battery_idx.is_none() {
            self.battery_legacy_idx = self.find_feature(FEAT_BATTERY_STATUS)?;
            if self.battery_legacy_idx.is_none() {
                self.battery_voltage_idx = self.find_feature(FEAT_BATTERY_VOLTAGE)?;
            }
        }
        self.wireless_idx = self.find_feature(FEAT_WIRELESS_STATUS)?;
        if self.dpi_idx.is_some() {
            self.wheel_idx = self.find_feature(FEAT_HIRES_WHEEL)?;
            self.thumb_idx = self.find_feature(FEAT_THUMBWHEEL)?;
            // Linux takes the ordinary buttons from the input device instead.
            if !cfg!(target_os = "linux") {
                self.divertible = self.read_divertible()?;
            }
        }
        // Mice have DPI; what is left is asked what a keyboard can do.
        if self.dpi_idx.is_none() {
            self.hosts_idx = self.find_feature(super::keyboard::FEAT_HOSTS)?;
            self.disable_idx = self.find_feature(super::keyboard::FEAT_DISABLE_KEYS)?;
            use super::keyboard::{FEAT_FN, FEAT_FN_HOSTS, FEAT_FN_NEW, FEAT_PLATFORMS};
            for feature in [FEAT_FN_HOSTS, FEAT_FN_NEW, FEAT_FN] {
                if let Some(idx) = self.find_feature(feature)? {
                    self.fn_swap = Some((feature, idx));
                    break;
                }
            }
            self.platform_idx = self.find_feature(FEAT_PLATFORMS)?;
            self.divertible = self.read_divertible()?;
        }
        self.change_host_idx = self.find_feature(super::change_host::FEAT_CHANGE_HOST)?;
        self.device_info_idx = self.find_feature(FEAT_DEVICE_INFO)?;
        self.check_places()?;
        self.host = self.read_host()?;
        if let Some(name) = self.read_name()? {
            self.name = name;
        }
        self.read_identity()?;
        Ok(true)
    }

    /// No two features share a place, so two that seem to mean an answer was taken for the wrong question.
    fn check_places(&self) -> Result<()> {
        let places = [
            self.reprog_idx,
            self.dpi_idx,
            self.smart_shift_idx,
            self.backlight_idx,
            self.battery_idx,
            self.battery_legacy_idx,
            self.battery_voltage_idx,
            self.wireless_idx,
            self.wheel_idx,
            self.thumb_idx,
            self.hosts_idx,
            self.disable_idx,
            self.fn_swap.map(|(_, idx)| idx),
            self.platform_idx,
            self.change_host_idx,
            self.device_info_idx,
        ];
        match twice(places) {
            Some(idx) => Err(anyhow::anyhow!("two features answered as number {idx}")),
            None => Ok(()),
        }
    }

    fn read_name(&self) -> Result<Option<String>> {
        let Some(idx) = self.find_feature(FEAT_DEVICE_NAME)? else { return Ok(None) };
        let Some(len) = self.request(idx, 0, &[], 1000)?.and_then(|r| r.first().copied()) else { return Ok(None) };
        let len = len as usize;
        let mut name = Vec::new();
        while name.len() < len {
            let Some(part) = self.request(idx, 1, &[name.len() as u8], 1000)? else { return Ok(None) };
            let take = part.len().min(len - name.len());
            if take == 0 {
                break;
            }
            name.extend_from_slice(&part[..take]);
        }
        Ok(String::from_utf8(name).ok())
    }

    /// DeviceInformation: a unit id (the same through any node) and the model's product ids.
    fn read_identity(&mut self) -> Result<()> {
        let Some(idx) = self.device_info_idx else { return Ok(()) };
        let Some(info) = self.request(idx, 0, &[], 1000)? else { return Ok(()) };
        if info.len() >= 13 {
            self.unit_id = unit_of(&info).unwrap_or_default();
            for pair in info[7..13].chunks(2) {
                let pid = u16::from_be_bytes([pair[0], pair[1]]);
                if pid != 0 && !self.product_ids.contains(&pid) {
                    self.product_ids.push(pid);
                }
            }
        }
        Ok(())
    }
}

/// The unit id in a DeviceInformation answer.
fn unit_of(info: &[u8]) -> Option<String> {
    Some(info.get(1..5)?.iter().map(|b| format!("{b:02x}")).collect())
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::nodes::{is_hid_name, worth_asking, Node};

    const UNIFYING: &str = "/sys/devices/usb1/1-1/1-1:1.2/0003:046D:C52B.0003";
    const PAIRED: &str = "/sys/devices/usb1/1-1/1-1:1.2/0003:046D:C52B.0003/0003:046D:4082.0007";

    fn node(receiver: bool, vendor: bool, sysfs: &str) -> Node {
        Node { receiver, vendor, sysfs: sysfs.to_string() }
    }

    #[test]
    fn a_paired_devices_node_is_reached_through_its_receiver() {
        assert_eq!(worth_asking(&[node(true, true, UNIFYING), node(false, true, PAIRED)]), [true, false]);
        // Without the receiver's own node, it is the only way in.
        assert_eq!(worth_asking(&[node(false, true, PAIRED)]), [true]);
    }

    #[test]
    fn only_the_receivers_vendor_interface_is_asked() {
        let bolt = |n: u8| format!("/sys/devices/usb1/1-2/1-2:1.{n}/0003:046D:C548.000{n}");
        let nodes = [node(true, false, &bolt(0)), node(true, false, &bolt(1)), node(true, true, &bolt(2))];
        assert_eq!(worth_asking(&nodes), [false, false, true]);
        // Where no interface shows a vendor page, all are asked.
        assert_eq!(worth_asking(&nodes[..2]), [true, true]);
    }

    #[test]
    fn devices_without_a_receiver_are_all_asked() {
        let bluetooth = "/sys/devices/virtual/misc/uhid/0005:046D:B023.0008";
        assert_eq!(worth_asking(&[node(true, true, UNIFYING), node(false, true, bluetooth)]), [true, true]);
    }

    #[test]
    fn matches_standard_and_extended_hid_names() {
        assert!(is_hid_name("0003:046D:C548.0002"));
        assert!(is_hid_name("0018:046D:B023.00010"));
        assert!(!is_hid_name("1-2:1.2"));
        assert!(!is_hid_name("0003:046D:C548"));
    }
}
