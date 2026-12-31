//! The app's tray icon, run as `hidpp-helper --tray <name>`. Electron's own tray opens its menu only
//! on right click under KDE and cannot be told to open it on left click; this one can.

use std::io::BufRead;
use std::sync::mpsc::{channel, Sender};

use ksni::blocking::TrayMethods;
use ksni::menu::{MenuItem, StandardItem};

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Told {
    Labels { open: String, exit: String },
}

struct AppTray {
    name: String,
    /// The menu's words, which the app sends in its own language; English until it does.
    open: String,
    exit: String,
    quit: Sender<()>,
}

impl ksni::Tray for AppTray {
    /// Either click opens the menu.
    const MENU_ON_ACTIVATE: bool = true;

    fn id(&self) -> String {
        "tactile".into()
    }

    fn title(&self) -> String {
        self.name.clone()
    }

    fn icon_name(&self) -> String {
        // The package installs the app's mark in one colour; a run from the checkout has only the theme's mouse.
        let installed = "/usr/share/icons/hicolor/symbolic/apps/tactile-symbolic.svg";
        if std::path::Path::new(installed).exists() { "tactile-symbolic" } else { "input-mouse" }.into()
    }

    fn menu(&self) -> Vec<MenuItem<Self>> {
        let item = |label: String, choice: &'static str| -> MenuItem<Self> {
            StandardItem {
                label,
                activate: Box::new(move |tray: &mut Self| {
                    if !crate::say(serde_json::json!({ "type": choice })) {
                        let _ = tray.quit.send(());
                    }
                }),
                ..Default::default()
            }
            .into()
        };
        vec![item(self.open.clone(), "open"), item(self.exit.clone(), "exit")]
    }
}

/// Shows the icon until the app closes our input.
pub fn run(name: String) -> anyhow::Result<()> {
    let (quit, quitting) = channel();
    let open = format!("Open {name}");
    let handle = AppTray { name, open, exit: "Exit".into(), quit: quit.clone() }.spawn()?;
    let menu = handle.clone();
    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines() {
            let Ok(line) = line else { break };
            if let Ok(Told::Labels { open, exit }) = serde_json::from_str(&line) {
                menu.update(|tray| {
                    tray.open = open;
                    tray.exit = exit;
                });
            }
        }
        let _ = quit.send(());
    });
    let _ = quitting.recv();
    handle.shutdown().wait();
    Ok(())
}
