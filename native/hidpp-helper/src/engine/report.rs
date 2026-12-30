//! What the app is told about the devices.

use super::*;

#[derive(Serialize, PartialEq, Clone)]
pub struct DeviceReport {
    pub id: String,
    pub connection: Option<&'static str>,
    pub online: bool,
    pub name: String,
    pub kind: &'static str,
    pub battery: Option<BatteryReading>,
    pub keyboard: Option<KeyboardState>,
    pub host: Option<Host>,
}

impl Engine {
    /// The device list, when it differs from the last one returned.
    pub fn changed_report(&mut self) -> Option<Vec<DeviceReport>> {
        let now: Vec<DeviceReport> = self
            .clients
            .iter()
            .map(|c| DeviceReport {
                id: c.unit_id.clone(),
                connection: c.connection,
                online: c.online,
                name: c.name.clone(),
                kind: if c.is_mouse() { "mouse" } else { "keyboard" },
                battery: c.battery.clone(),
                keyboard: c.keyboard.clone(),
                host: c.host,
            })
            .collect();
        (self.reported.as_ref() != Some(&now)).then(|| {
            self.reported = Some(now.clone());
            now
        })
    }

    /// Current values read from the devices, for `--probe`. Writes nothing.
    pub fn probe_report(&self) -> Vec<serde_json::Value> {
        self.clients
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
            .collect()
    }
}
