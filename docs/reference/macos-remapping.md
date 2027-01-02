# Remapping options on macOS

"Before" is the audit of the Mac build before this work; "Now" is what the code does. **Nothing here has been tried
with a real mouse or keyboard**, and no key, click or scroll has been sent with Accessibility allowed.

Path of an action: the page saves it, `electron/devices/config.ts` turns it into an id, the device helper takes the
control over HID++ (`engine/apply.rs`), and `actions.rs` and `platform/macos/inject.rs` send it. `electron/flow-engine`
(moving between computers) plays no part in remapping. `electron/ring/run.ts` runs only Actions Ring items.

| Option | Before | Cause | Now |
| --- | --- | --- | --- |
| Keyboard shortcut | Broken | Nothing taken over, nothing sent; Option recorded a symbol | Sent as CGEvents; Super is Command |
| Back, Forward | Broken | Only native, which Safari and Finder ignore | Command+[ and Command+] |
| Middle button, Advanced click | Broken | Not taken over, nothing sent | Mouse clicks |
| Context menu | Broken | No Compose key | Right click |
| Gestures and their presets | Broken | Not taken over | Taken over, movement read over HID++ |
| Thumb wheel: horizontal scroll, zoom, volume, tabs, brightness, shortcut | Broken | Not taken over, no scrolling | Done |
| Wheel speed, acceleration, direction | Broken | Wheel not taken over | Done, following the "natural scrolling" setting |
| Insert, Home, End, Page up and down keys | Missing | No keyboard hook | Event tap |
| F keys and top-right keys | Broken | Not taken over | Taken over over HID++ |
| Copy, Cut, Paste, Undo, Redo, New tab, Close, Minimize | Broken | Control and Windows shortcuts | Command shortcuts |
| Desktop left and right, Task view, Show desktop | Broken | Not mapped | Control+arrows, F11 |
| Snap left and right, Maximize | Broken | Not mapped | macOS 15 tiling shortcuts (Fn+Control) |
| Switch application, Lock, Emoji, Input language | Broken | Not mapped (Input language: missing everywhere) | Command+Tab, Control+Command+Q and +Space, Control+Space |
| Screen capture, Print screen, Screenshot area | Broken | No such key | Command+Shift+3 and 4 |
| Zoom in, out, reset; Rotate; Pan | Broken | Control shortcuts | Command shortcuts; arrows |
| Start menu | Broken | No Start menu | Apps (Launchpad before macOS 26) |
| Home folder, Calculator | Broken | Not sent | Opened with `open` |
| Volume, mute, play, next, previous, brightness | Broken | No media events | System media events |
| Microphone mute | Broken | No key | Sets input volume to 0, and back to 75 |
| Open application, file, folder, web page | Missing | Not built on any system | macOS only, chosen per button or key |
| Show Actions Ring | Broken (fixed earlier) | Not taken over | Works |
| Backlight up and down, Shift wheel mode | Broken | Not taken over | Done by the device |
| Spotlight Effects | Missing | Windows and KDE only | Highlight and laser; no magnifier |
| Do nothing | Broken | Not taken over | Done |
| Add and Close desktop, Notifications, Dictation, Stop, Insert (as an action) | Missing | No way to send them | Greyed out, with the reason |
| Change pointer speed, Set screen brightness | Missing | Not built on any system | Greyed out, with the reason |

Easy-Switch is not a remapping option: its tab shows channels. There is no DPI or profile-switch action.

## Limits

- **Accessibility** is needed to send anything. Without it only controls that need nothing sent are taken over (the
  ring, Open actions, backlight, wheel mode, Spotlight), and the rest keep their usual job.
- A remapped Insert, Home, End or Page key is remapped on **every** keyboard, the built-in one included.
- Shortcuts are sent by their place on a US keyboard.
- Snap and Maximize need macOS 15. Their Fn shortcuts, F11, the scroll direction and the media keys are the parts
  most likely to need correcting on a real Mac.
- An Open action cannot be set on one direction of a gesture.
- The new Mac wording is in English only.
