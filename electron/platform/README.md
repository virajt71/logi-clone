# Per-system code (main process)

| Folder | What is in it |
| --- | --- |
| `linux/` | Desktop entries and icons, the Bluetooth manager, and KDE: the window in front, the ring shortcut, raising |
| `windows/` | Start menu programs and the ring shortcut |
| `macos/` | Not started |

`main.ts` picks between them by `process.platform`. Code both use stays outside this folder; neither system's folder
imports from the other. There is no `android/` here, as Electron does not run on Android.
