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
        let now: Vec<DeviceReport> = self.devices.iter().map(|d| d.state.report.clone()).collect();
        (self.reported.as_ref() != Some(&now)).then(|| {
            self.reported = Some(now.clone());
            now
        })
    }
}
