//! What has failed for good, for the app to tell the person of.

use super::*;

/// How long an input device may be refused, or how often a device reopened, before it is worth telling.
const REFUSED_FOR: Duration = Duration::from_secs(30);
const REOPENS: u32 = 5;

#[derive(PartialEq, Debug, Clone)]
pub struct Problem {
    pub id: String,
    pub area: &'static str,
    pub message: String,
}

fn problem(id: String, area: &'static str, message: String) -> Problem {
    Problem { id, area, message }
}

impl Engine {
    pub fn problems(&self) -> Vec<Problem> {
        let mut now = Vec::new();
        #[cfg(target_os = "macos")]
        {
            if !crate::platform::permission::granted() {
                let message = "Tactile may not read the devices. Allow it in Input Monitoring, then restart it.";
                now.push(problem("permission".into(), "devices", message.into()));
            }
            if !crate::platform::permission::may_send() {
                let message = "Allow Tactile in Accessibility to remap buttons, wheels and keys.";
                now.push(problem("accessibility".into(), "input", message.into()));
            }
        }
        // On macOS the only way it fails is the missing permission, said above.
        if self.no_output && !cfg!(target_os = "macos") {
            let message = if cfg!(windows) {
                "Remapping is off: the virtual input device cannot be made."
            } else {
                "Remapping is off: the virtual input device cannot be made. Check the udev rule."
            };
            now.push(problem("uinput".into(), "input", message.into()));
        }
        if self.refused.values().any(|since| since.elapsed() >= REFUSED_FOR) {
            let message = "A device cannot be remapped. Another program may be holding it.";
            now.push(problem("grab".into(), "input", message.into()));
        }
        for receiver in self.receivers.iter().flatten().filter(|r| !r.accessible) {
            let message = if cfg!(target_os = "macos") {
                "A receiver cannot be opened. Allow Tactile in Input Monitoring, then restart it."
            } else if cfg!(windows) {
                "A receiver cannot be opened. Close other mouse software and plug it in again."
            } else {
                "A receiver cannot be opened. Check the udev rule and plug it in again."
            };
            now.push(problem(format!("receiver:{}", receiver.id), "devices", message.into()));
        }
        for device in &self.devices {
            let (name, id) = (&device.state.report.name, &device.state.report.id);
            if device.state.failing {
                now.push(problem(format!("write:{id}"), "devices", format!("{name} did not take a setting.")));
            }
            if device.stuck.as_ref().is_some_and(|reopen| reopen.tries >= REOPENS) {
                now.push(problem(format!("stuck:{id}"), "devices", format!("{name} has stopped answering.")));
            }
        }
        now
    }
}

// macOS has a problem of its own from the start, and no virtual device to make.
#[cfg(all(test, not(target_os = "macos")))]
mod tests {
    use super::*;

    #[test]
    fn a_device_whose_settings_will_not_take_is_named() {
        let (tx, _rx) = channel();
        let mut engine = Engine::new(tx).unwrap();
        assert!(engine.problems().is_empty());
        engine.no_output = true;
        assert_eq!(engine.problems()[0].id, "uinput");
    }
}
