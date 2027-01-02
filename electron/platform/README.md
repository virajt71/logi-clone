# Per-system code (main process)

| Folder | What is in it |
| --- | --- |
| `linux/` | Desktop entries and icons, the Bluetooth manager, the keyboard layout, and KDE: the window in front, the ring shortcut, raising |
| `windows/` | Start menu programs, the ring shortcut and the keyboard layout |
| `macos/` | Installed applications and the application in front |

`main.ts` picks between them by `process.platform`. Code both use stays outside this folder; neither system's folder
imports from the other. There is no `android/` here, as Electron does not run on Android.
