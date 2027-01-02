# macOS test report

Made 2027-01-01 by `npm run audit:mac`, with a pretend mouse and keyboard. **A pass is not proof on hardware:** simulated
passes show that the right thing would be sent, and passes in the app that a screen works and tells the helper. Neither
shows that a real device responds or that macOS acts on a shortcut. The real-input events were caught before macOS
acted on them, and for volume only their kind was read back, not which key they carry.

## Summary

| Result | Count |
| --- | --- |
| Fails | 0 |
| Left to the device | 25 |
| Passes (simulated) | 1499 |
| Passes (real input) | 7 |
| Passes (in the app) | 308 |
| Not available | 140 |
| Needs a hand check | 8 |
| Needs the device | 8 |

## To fix (0)

Nothing failed.

## Needs a hand check

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Actions Ring item | Actions Ring: File Manager | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Tactile | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: New Note | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Sleep | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Flow | Sharing and crossing between two computers | Needs a hand check | Needs a second computer; Flow has not been written or tried for macOS. |
| Ring editor | Export and import of a ring | Needs a hand check | Uses system file dialogs; the file format has unit tests. |
| App settings | Backup and restore | Needs a hand check | Uses system file dialogs; reading and writing have unit tests. |
| Add Device | Bluetooth opens the system settings | Needs a hand check | Opens System Settings; what is opened has a unit test. |

## Needs the device

- [ ] The helper finds a Bolt or Unifying receiver, and a Bluetooth or cabled device
- [ ] macOS asks for Input Monitoring, and the devices open once it is allowed
- [ ] Pairing a device to a receiver
- [ ] A real button, wheel and key press arrives, and the control keeps working after the app quits
- [ ] macOS acts on each shortcut: window tiling, Mission Control, Show Desktop, screenshots, Lock
- [ ] Scroll direction and speed with "natural scrolling" on and off
- [ ] DPI, SmartShift and backlight changes are felt and seen on the devices
- [ ] Devices come back after sleep

## Everything tested

<details>
<summary>Mouse button (257)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Mouse button | Wheel button: Middle button | Left to the device | Left to the device, which does this itself. |
| Mouse button | Wheel button: Shift wheel mode | Passes (simulated) | Tells the mouse to change its wheel mode |
| Mouse button | Wheel button: Task view | Passes (simulated) | Sends Control+Up |
| Mouse button | Wheel button: Show/hide desktop | Passes (simulated) | Sends F11 |
| Mouse button | Wheel button: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Mouse button | Wheel button: Spotlight Effects | Passes (simulated) | Shows the pointer effect |
| Mouse button | Wheel button: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Mouse button | Wheel button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse button | Wheel button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse button | Wheel button: Advanced click | Passes (simulated) | Sends Left click |
| Mouse button | Wheel button: Back | Passes (simulated) | Sends Command+[ |
| Mouse button | Wheel button: Brightness down | Passes (simulated) | Sends Brightness down |
| Mouse button | Wheel button: Brightness up | Passes (simulated) | Sends Brightness up |
| Mouse button | Wheel button: Calculator | Passes (simulated) | Sends Calculator |
| Mouse button | Wheel button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse button | Wheel button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse button | Wheel button: Close window | Passes (simulated) | Sends Command+W |
| Mouse button | Wheel button: Copy | Passes (simulated) | Sends Command+C |
| Mouse button | Wheel button: Cut | Passes (simulated) | Sends Command+X |
| Mouse button | Wheel button: Desktop left | Passes (simulated) | Sends Control+Left |
| Mouse button | Wheel button: Desktop right | Passes (simulated) | Sends Control+Right |
| Mouse button | Wheel button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse button | Wheel button: Do nothing | Passes (simulated) | Does nothing |
| Mouse button | Wheel button: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Wheel button: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Wheel button: Forward | Passes (simulated) | Sends Command+] |
| Mouse button | Wheel button: Input language | Passes (simulated) | Sends Control+Space |
| Mouse button | Wheel button: Lock | Passes (simulated) | Sends Control+Command+Q |
| Mouse button | Wheel button: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Mouse button | Wheel button: Minimize window | Passes (simulated) | Sends Command+M |
| Mouse button | Wheel button: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Mouse button | Wheel button: New browser tab | Passes (simulated) | Sends Command+T |
| Mouse button | Wheel button: Next | Passes (simulated) | Sends Next track |
| Mouse button | Wheel button: Open application | Passes (simulated) | run /usr/bin/open -b com.apple.calculator |
| Mouse button | Wheel button: Open file | Passes (simulated) | run /usr/bin/open /etc/hosts |
| Mouse button | Wheel button: Open folder | Passes (simulated) | run /usr/bin/open /tmp |
| Mouse button | Wheel button: Open web page | Passes (simulated) | run /usr/bin/open https://example.com |
| Mouse button | Wheel button: Paste | Passes (simulated) | Sends Command+V |
| Mouse button | Wheel button: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Mouse button | Wheel button: Previous | Passes (simulated) | Sends Previous track |
| Mouse button | Wheel button: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Wheel button: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Mouse button | Wheel button: Right Ctrl | Passes (simulated) | Sends Right Control |
| Mouse button | Wheel button: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Wheel button: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Mouse button | Wheel button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse button | Wheel button: Stop | Not available | macOS has no Stop media key. |
| Mouse button | Wheel button: Switch application | Passes (simulated) | Sends Command+Tab |
| Mouse button | Wheel button: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Mouse button | Wheel button: Undo | Passes (simulated) | Sends Command+Z |
| Mouse button | Wheel button: Volume down | Passes (simulated) | Sends Volume down |
| Mouse button | Wheel button: Volume up | Passes (simulated) | Sends Volume up |
| Mouse button | Wheel button: Zoom in | Passes (simulated) | Sends Command+= |
| Mouse button | Wheel button: Zoom out | Passes (simulated) | Sends Command+- |
| Mouse button | Top button: Shift wheel mode | Left to the device | Left to the device, which does this itself. |
| Mouse button | Top button: Task view | Passes (simulated) | Sends Control+Up |
| Mouse button | Top button: Middle button | Passes (simulated) | Sends Middle click |
| Mouse button | Top button: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Top button: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Top button: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Mouse button | Top button: Spotlight Effects | Passes (simulated) | Shows the pointer effect |
| Mouse button | Top button: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Mouse button | Top button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse button | Top button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse button | Top button: Advanced click | Passes (simulated) | Sends Left click |
| Mouse button | Top button: Back | Passes (simulated) | Sends Command+[ |
| Mouse button | Top button: Brightness down | Passes (simulated) | Sends Brightness down |
| Mouse button | Top button: Brightness up | Passes (simulated) | Sends Brightness up |
| Mouse button | Top button: Calculator | Passes (simulated) | Sends Calculator |
| Mouse button | Top button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse button | Top button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse button | Top button: Close window | Passes (simulated) | Sends Command+W |
| Mouse button | Top button: Copy | Passes (simulated) | Sends Command+C |
| Mouse button | Top button: Cut | Passes (simulated) | Sends Command+X |
| Mouse button | Top button: Desktop left | Passes (simulated) | Sends Control+Left |
| Mouse button | Top button: Desktop right | Passes (simulated) | Sends Control+Right |
| Mouse button | Top button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse button | Top button: Do nothing | Passes (simulated) | Does nothing |
| Mouse button | Top button: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Top button: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Top button: Forward | Passes (simulated) | Sends Command+] |
| Mouse button | Top button: Input language | Passes (simulated) | Sends Control+Space |
| Mouse button | Top button: Lock | Passes (simulated) | Sends Control+Command+Q |
| Mouse button | Top button: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Mouse button | Top button: Minimize window | Passes (simulated) | Sends Command+M |
| Mouse button | Top button: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Mouse button | Top button: New browser tab | Passes (simulated) | Sends Command+T |
| Mouse button | Top button: Next | Passes (simulated) | Sends Next track |
| Mouse button | Top button: Open application | Passes (simulated) | run /usr/bin/open -b com.apple.calculator |
| Mouse button | Top button: Open file | Passes (simulated) | run /usr/bin/open /etc/hosts |
| Mouse button | Top button: Open folder | Passes (simulated) | run /usr/bin/open /tmp |
| Mouse button | Top button: Open web page | Passes (simulated) | run /usr/bin/open https://example.com |
| Mouse button | Top button: Paste | Passes (simulated) | Sends Command+V |
| Mouse button | Top button: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Mouse button | Top button: Previous | Passes (simulated) | Sends Previous track |
| Mouse button | Top button: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Mouse button | Top button: Right Ctrl | Passes (simulated) | Sends Right Control |
| Mouse button | Top button: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Mouse button | Top button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse button | Top button: Stop | Not available | macOS has no Stop media key. |
| Mouse button | Top button: Switch application | Passes (simulated) | Sends Command+Tab |
| Mouse button | Top button: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Mouse button | Top button: Undo | Passes (simulated) | Sends Command+Z |
| Mouse button | Top button: Volume down | Passes (simulated) | Sends Volume down |
| Mouse button | Top button: Volume up | Passes (simulated) | Sends Volume up |
| Mouse button | Top button: Zoom in | Passes (simulated) | Sends Command+= |
| Mouse button | Top button: Zoom out | Passes (simulated) | Sends Command+- |
| Mouse button | Forward button: Forward | Passes (simulated) | Sends Command+] |
| Mouse button | Forward button: Paste | Passes (simulated) | Sends Command+V |
| Mouse button | Forward button: Volume up | Passes (simulated) | Sends Volume up |
| Mouse button | Forward button: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Mouse button | Forward button: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Mouse button | Forward button: Spotlight Effects | Passes (simulated) | Shows the pointer effect |
| Mouse button | Forward button: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Mouse button | Forward button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse button | Forward button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse button | Forward button: Advanced click | Passes (simulated) | Sends Left click |
| Mouse button | Forward button: Back | Passes (simulated) | Sends Command+[ |
| Mouse button | Forward button: Brightness down | Passes (simulated) | Sends Brightness down |
| Mouse button | Forward button: Brightness up | Passes (simulated) | Sends Brightness up |
| Mouse button | Forward button: Calculator | Passes (simulated) | Sends Calculator |
| Mouse button | Forward button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse button | Forward button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse button | Forward button: Close window | Passes (simulated) | Sends Command+W |
| Mouse button | Forward button: Copy | Passes (simulated) | Sends Command+C |
| Mouse button | Forward button: Cut | Passes (simulated) | Sends Command+X |
| Mouse button | Forward button: Desktop left | Passes (simulated) | Sends Control+Left |
| Mouse button | Forward button: Desktop right | Passes (simulated) | Sends Control+Right |
| Mouse button | Forward button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse button | Forward button: Do nothing | Passes (simulated) | Does nothing |
| Mouse button | Forward button: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Forward button: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Forward button: Input language | Passes (simulated) | Sends Control+Space |
| Mouse button | Forward button: Lock | Passes (simulated) | Sends Control+Command+Q |
| Mouse button | Forward button: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Mouse button | Forward button: Minimize window | Passes (simulated) | Sends Command+M |
| Mouse button | Forward button: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Mouse button | Forward button: New browser tab | Passes (simulated) | Sends Command+T |
| Mouse button | Forward button: Next | Passes (simulated) | Sends Next track |
| Mouse button | Forward button: Open application | Passes (simulated) | run /usr/bin/open -b com.apple.calculator |
| Mouse button | Forward button: Open file | Passes (simulated) | run /usr/bin/open /etc/hosts |
| Mouse button | Forward button: Open folder | Passes (simulated) | run /usr/bin/open /tmp |
| Mouse button | Forward button: Open web page | Passes (simulated) | run /usr/bin/open https://example.com |
| Mouse button | Forward button: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Mouse button | Forward button: Previous | Passes (simulated) | Sends Previous track |
| Mouse button | Forward button: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Forward button: Right Ctrl | Passes (simulated) | Sends Right Control |
| Mouse button | Forward button: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Forward button: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Mouse button | Forward button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse button | Forward button: Stop | Not available | macOS has no Stop media key. |
| Mouse button | Forward button: Switch application | Passes (simulated) | Sends Command+Tab |
| Mouse button | Forward button: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Mouse button | Forward button: Undo | Passes (simulated) | Sends Command+Z |
| Mouse button | Forward button: Volume down | Passes (simulated) | Sends Volume down |
| Mouse button | Forward button: Zoom in | Passes (simulated) | Sends Command+= |
| Mouse button | Forward button: Zoom out | Passes (simulated) | Sends Command+- |
| Mouse button | Back button: Back | Passes (simulated) | Sends Command+[ |
| Mouse button | Back button: Copy | Passes (simulated) | Sends Command+C |
| Mouse button | Back button: Volume down | Passes (simulated) | Sends Volume down |
| Mouse button | Back button: Undo | Passes (simulated) | Sends Command+Z |
| Mouse button | Back button: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Mouse button | Back button: Spotlight Effects | Passes (simulated) | Shows the pointer effect |
| Mouse button | Back button: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Mouse button | Back button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse button | Back button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse button | Back button: Advanced click | Passes (simulated) | Sends Left click |
| Mouse button | Back button: Brightness down | Passes (simulated) | Sends Brightness down |
| Mouse button | Back button: Brightness up | Passes (simulated) | Sends Brightness up |
| Mouse button | Back button: Calculator | Passes (simulated) | Sends Calculator |
| Mouse button | Back button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse button | Back button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse button | Back button: Close window | Passes (simulated) | Sends Command+W |
| Mouse button | Back button: Cut | Passes (simulated) | Sends Command+X |
| Mouse button | Back button: Desktop left | Passes (simulated) | Sends Control+Left |
| Mouse button | Back button: Desktop right | Passes (simulated) | Sends Control+Right |
| Mouse button | Back button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse button | Back button: Do nothing | Passes (simulated) | Does nothing |
| Mouse button | Back button: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Back button: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Back button: Forward | Passes (simulated) | Sends Command+] |
| Mouse button | Back button: Input language | Passes (simulated) | Sends Control+Space |
| Mouse button | Back button: Lock | Passes (simulated) | Sends Control+Command+Q |
| Mouse button | Back button: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Mouse button | Back button: Minimize window | Passes (simulated) | Sends Command+M |
| Mouse button | Back button: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Mouse button | Back button: New browser tab | Passes (simulated) | Sends Command+T |
| Mouse button | Back button: Next | Passes (simulated) | Sends Next track |
| Mouse button | Back button: Open application | Passes (simulated) | run /usr/bin/open -b com.apple.calculator |
| Mouse button | Back button: Open file | Passes (simulated) | run /usr/bin/open /etc/hosts |
| Mouse button | Back button: Open folder | Passes (simulated) | run /usr/bin/open /tmp |
| Mouse button | Back button: Open web page | Passes (simulated) | run /usr/bin/open https://example.com |
| Mouse button | Back button: Paste | Passes (simulated) | Sends Command+V |
| Mouse button | Back button: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Mouse button | Back button: Previous | Passes (simulated) | Sends Previous track |
| Mouse button | Back button: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Back button: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Mouse button | Back button: Right Ctrl | Passes (simulated) | Sends Right Control |
| Mouse button | Back button: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Back button: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Mouse button | Back button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse button | Back button: Stop | Not available | macOS has no Stop media key. |
| Mouse button | Back button: Switch application | Passes (simulated) | Sends Command+Tab |
| Mouse button | Back button: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Mouse button | Back button: Volume up | Passes (simulated) | Sends Volume up |
| Mouse button | Back button: Zoom in | Passes (simulated) | Sends Command+= |
| Mouse button | Back button: Zoom out | Passes (simulated) | Sends Command+- |
| Mouse button | Thumb button: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Mouse button | Thumb button: Spotlight Effects | Passes (simulated) | Shows the pointer effect |
| Mouse button | Thumb button: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Mouse button | Thumb button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse button | Thumb button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse button | Thumb button: Advanced click | Passes (simulated) | Sends Left click |
| Mouse button | Thumb button: Back | Passes (simulated) | Sends Command+[ |
| Mouse button | Thumb button: Brightness down | Passes (simulated) | Sends Brightness down |
| Mouse button | Thumb button: Brightness up | Passes (simulated) | Sends Brightness up |
| Mouse button | Thumb button: Calculator | Passes (simulated) | Sends Calculator |
| Mouse button | Thumb button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse button | Thumb button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse button | Thumb button: Close window | Passes (simulated) | Sends Command+W |
| Mouse button | Thumb button: Copy | Passes (simulated) | Sends Command+C |
| Mouse button | Thumb button: Cut | Passes (simulated) | Sends Command+X |
| Mouse button | Thumb button: Desktop left | Passes (simulated) | Sends Control+Left |
| Mouse button | Thumb button: Desktop right | Passes (simulated) | Sends Control+Right |
| Mouse button | Thumb button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse button | Thumb button: Do nothing | Passes (simulated) | Does nothing |
| Mouse button | Thumb button: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Thumb button: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Mouse button | Thumb button: Forward | Passes (simulated) | Sends Command+] |
| Mouse button | Thumb button: Input language | Passes (simulated) | Sends Control+Space |
| Mouse button | Thumb button: Lock | Passes (simulated) | Sends Control+Command+Q |
| Mouse button | Thumb button: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Mouse button | Thumb button: Minimize window | Passes (simulated) | Sends Command+M |
| Mouse button | Thumb button: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Mouse button | Thumb button: New browser tab | Passes (simulated) | Sends Command+T |
| Mouse button | Thumb button: Next | Passes (simulated) | Sends Next track |
| Mouse button | Thumb button: Open application | Passes (simulated) | run /usr/bin/open -b com.apple.calculator |
| Mouse button | Thumb button: Open file | Passes (simulated) | run /usr/bin/open /etc/hosts |
| Mouse button | Thumb button: Open folder | Passes (simulated) | run /usr/bin/open /tmp |
| Mouse button | Thumb button: Open web page | Passes (simulated) | run /usr/bin/open https://example.com |
| Mouse button | Thumb button: Paste | Passes (simulated) | Sends Command+V |
| Mouse button | Thumb button: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Mouse button | Thumb button: Previous | Passes (simulated) | Sends Previous track |
| Mouse button | Thumb button: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Thumb button: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Mouse button | Thumb button: Right Ctrl | Passes (simulated) | Sends Right Control |
| Mouse button | Thumb button: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Mouse button | Thumb button: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Mouse button | Thumb button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse button | Thumb button: Stop | Not available | macOS has no Stop media key. |
| Mouse button | Thumb button: Switch application | Passes (simulated) | Sends Command+Tab |
| Mouse button | Thumb button: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Mouse button | Thumb button: Undo | Passes (simulated) | Sends Command+Z |
| Mouse button | Thumb button: Volume down | Passes (simulated) | Sends Volume down |
| Mouse button | Thumb button: Volume up | Passes (simulated) | Sends Volume up |
| Mouse button | Thumb button: Zoom in | Passes (simulated) | Sends Command+= |
| Mouse button | Thumb button: Zoom out | Passes (simulated) | Sends Command+- |

</details>

<details>
<summary>Gesture (191)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Gesture | Wheel button: Virtual desktops: Desktop left (left) | Passes (simulated) | Sends Control+Left |
| Gesture | Wheel button: Virtual desktops: Desktop right (right) | Passes (simulated) | Sends Control+Right |
| Gesture | Wheel button: Virtual desktops: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Wheel button: Virtual desktops: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Wheel button: Virtual desktops: Task view (click) | Passes (simulated) | Sends Control+Up |
| Gesture | Wheel button: Media controls: Previous (left) | Passes (simulated) | Sends Previous track |
| Gesture | Wheel button: Media controls: Next (right) | Passes (simulated) | Sends Next track |
| Gesture | Wheel button: Media controls: Volume up (up) | Passes (simulated) | Sends Volume up |
| Gesture | Wheel button: Media controls: Volume down (down) | Passes (simulated) | Sends Volume down |
| Gesture | Wheel button: Media controls: Play/Pause (click) | Passes (simulated) | Sends Play/Pause |
| Gesture | Wheel button: Window management: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Wheel button: Window management: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Wheel button: Window management: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Wheel button: Window management: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Wheel button: Window management: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Wheel button: App navigation: Switch application (left) | Passes (simulated) | Sends Command+Tab |
| Gesture | Wheel button: App navigation: Switch application (right) | Passes (simulated) | Sends Command+Tab |
| Gesture | Wheel button: App navigation: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Wheel button: App navigation: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Wheel button: App navigation: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Wheel button: Zoom / Rotate: Rotate (left) | Passes (simulated) | Sends Command+L |
| Gesture | Wheel button: Zoom / Rotate: Rotate (right) | Passes (simulated) | Sends Command+R |
| Gesture | Wheel button: Zoom / Rotate: Zoom in (up) | Passes (simulated) | Sends Command+= |
| Gesture | Wheel button: Zoom / Rotate: Zoom out (down) | Passes (simulated) | Sends Command+- |
| Gesture | Wheel button: Zoom / Rotate: Zoom reset (click) | Passes (simulated) | Sends Command+0 |
| Gesture | Wheel button: Pan: Pan (left) | Passes (simulated) | Sends Left |
| Gesture | Wheel button: Pan: Pan (right) | Passes (simulated) | Sends Right |
| Gesture | Wheel button: Pan: Pan (up) | Passes (simulated) | Sends Up |
| Gesture | Wheel button: Pan: Pan (down) | Passes (simulated) | Sends Down |
| Gesture | Wheel button: Pan: Middle button (click) | Passes (simulated) | Sends Middle click |
| Gesture | Wheel button: Arrange windows: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Wheel button: Arrange windows: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Wheel button: Arrange windows: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Wheel button: Arrange windows: Minimize window (down) | Passes (simulated) | Sends Command+M |
| Gesture | Wheel button: Arrange windows: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Forward button: Virtual desktops: Desktop left (left) | Passes (simulated) | Sends Control+Left |
| Gesture | Forward button: Virtual desktops: Desktop right (right) | Passes (simulated) | Sends Control+Right |
| Gesture | Forward button: Virtual desktops: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Forward button: Virtual desktops: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Forward button: Virtual desktops: Task view (click) | Passes (simulated) | Sends Control+Up |
| Gesture | Forward button: Media controls: Previous (left) | Passes (simulated) | Sends Previous track |
| Gesture | Forward button: Media controls: Next (right) | Passes (simulated) | Sends Next track |
| Gesture | Forward button: Media controls: Volume up (up) | Passes (simulated) | Sends Volume up |
| Gesture | Forward button: Media controls: Volume down (down) | Passes (simulated) | Sends Volume down |
| Gesture | Forward button: Media controls: Play/Pause (click) | Passes (simulated) | Sends Play/Pause |
| Gesture | Forward button: Window management: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Forward button: Window management: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Forward button: Window management: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Forward button: Window management: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Forward button: Window management: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Forward button: App navigation: Switch application (left) | Passes (simulated) | Sends Command+Tab |
| Gesture | Forward button: App navigation: Switch application (right) | Passes (simulated) | Sends Command+Tab |
| Gesture | Forward button: App navigation: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Forward button: App navigation: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Forward button: App navigation: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Forward button: Zoom / Rotate: Rotate (left) | Passes (simulated) | Sends Command+L |
| Gesture | Forward button: Zoom / Rotate: Rotate (right) | Passes (simulated) | Sends Command+R |
| Gesture | Forward button: Zoom / Rotate: Zoom in (up) | Passes (simulated) | Sends Command+= |
| Gesture | Forward button: Zoom / Rotate: Zoom out (down) | Passes (simulated) | Sends Command+- |
| Gesture | Forward button: Zoom / Rotate: Zoom reset (click) | Passes (simulated) | Sends Command+0 |
| Gesture | Forward button: Pan: Pan (left) | Passes (simulated) | Sends Left |
| Gesture | Forward button: Pan: Pan (right) | Passes (simulated) | Sends Right |
| Gesture | Forward button: Pan: Pan (up) | Passes (simulated) | Sends Up |
| Gesture | Forward button: Pan: Pan (down) | Passes (simulated) | Sends Down |
| Gesture | Forward button: Pan: Middle button (click) | Passes (simulated) | Sends Middle click |
| Gesture | Forward button: Arrange windows: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Forward button: Arrange windows: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Forward button: Arrange windows: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Forward button: Arrange windows: Minimize window (down) | Passes (simulated) | Sends Command+M |
| Gesture | Forward button: Arrange windows: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Back button: Virtual desktops: Desktop left (left) | Passes (simulated) | Sends Control+Left |
| Gesture | Back button: Virtual desktops: Desktop right (right) | Passes (simulated) | Sends Control+Right |
| Gesture | Back button: Virtual desktops: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Back button: Virtual desktops: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Back button: Virtual desktops: Task view (click) | Passes (simulated) | Sends Control+Up |
| Gesture | Back button: Media controls: Previous (left) | Passes (simulated) | Sends Previous track |
| Gesture | Back button: Media controls: Next (right) | Passes (simulated) | Sends Next track |
| Gesture | Back button: Media controls: Volume up (up) | Passes (simulated) | Sends Volume up |
| Gesture | Back button: Media controls: Volume down (down) | Passes (simulated) | Sends Volume down |
| Gesture | Back button: Media controls: Play/Pause (click) | Passes (simulated) | Sends Play/Pause |
| Gesture | Back button: Window management: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Back button: Window management: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Back button: Window management: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Back button: Window management: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Back button: Window management: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Back button: App navigation: Switch application (left) | Passes (simulated) | Sends Command+Tab |
| Gesture | Back button: App navigation: Switch application (right) | Passes (simulated) | Sends Command+Tab |
| Gesture | Back button: App navigation: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Back button: App navigation: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Back button: App navigation: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Back button: Zoom / Rotate: Rotate (left) | Passes (simulated) | Sends Command+L |
| Gesture | Back button: Zoom / Rotate: Rotate (right) | Passes (simulated) | Sends Command+R |
| Gesture | Back button: Zoom / Rotate: Zoom in (up) | Passes (simulated) | Sends Command+= |
| Gesture | Back button: Zoom / Rotate: Zoom out (down) | Passes (simulated) | Sends Command+- |
| Gesture | Back button: Zoom / Rotate: Zoom reset (click) | Passes (simulated) | Sends Command+0 |
| Gesture | Back button: Pan: Pan (left) | Passes (simulated) | Sends Left |
| Gesture | Back button: Pan: Pan (right) | Passes (simulated) | Sends Right |
| Gesture | Back button: Pan: Pan (up) | Passes (simulated) | Sends Up |
| Gesture | Back button: Pan: Pan (down) | Passes (simulated) | Sends Down |
| Gesture | Back button: Pan: Middle button (click) | Passes (simulated) | Sends Middle click |
| Gesture | Back button: Arrange windows: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Back button: Arrange windows: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Back button: Arrange windows: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Back button: Arrange windows: Minimize window (down) | Passes (simulated) | Sends Command+M |
| Gesture | Back button: Arrange windows: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: Virtual desktops: Desktop left (left) | Passes (simulated) | Sends Control+Left |
| Gesture | Thumb button: Virtual desktops: Desktop right (right) | Passes (simulated) | Sends Control+Right |
| Gesture | Thumb button: Virtual desktops: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Thumb button: Virtual desktops: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Thumb button: Virtual desktops: Task view (click) | Passes (simulated) | Sends Control+Up |
| Gesture | Thumb button: Media controls: Previous (left) | Passes (simulated) | Sends Previous track |
| Gesture | Thumb button: Media controls: Next (right) | Passes (simulated) | Sends Next track |
| Gesture | Thumb button: Media controls: Volume up (up) | Passes (simulated) | Sends Volume up |
| Gesture | Thumb button: Media controls: Volume down (down) | Passes (simulated) | Sends Volume down |
| Gesture | Thumb button: Media controls: Play/Pause (click) | Passes (simulated) | Sends Play/Pause |
| Gesture | Thumb button: Window management: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Thumb button: Window management: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Thumb button: Window management: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Thumb button: Window management: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Thumb button: Window management: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: App navigation: Switch application (left) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: App navigation: Switch application (right) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: App navigation: Start menu (up) | Passes (simulated) | run /usr/bin/open -b com.apple.apps.launcher |
| Gesture | Thumb button: App navigation: Show/hide desktop (down) | Passes (simulated) | Sends F11 |
| Gesture | Thumb button: App navigation: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: Zoom / Rotate: Rotate (left) | Passes (simulated) | Sends Command+L |
| Gesture | Thumb button: Zoom / Rotate: Rotate (right) | Passes (simulated) | Sends Command+R |
| Gesture | Thumb button: Zoom / Rotate: Zoom in (up) | Passes (simulated) | Sends Command+= |
| Gesture | Thumb button: Zoom / Rotate: Zoom out (down) | Passes (simulated) | Sends Command+- |
| Gesture | Thumb button: Zoom / Rotate: Zoom reset (click) | Passes (simulated) | Sends Command+0 |
| Gesture | Thumb button: Pan: Pan (left) | Passes (simulated) | Sends Left |
| Gesture | Thumb button: Pan: Pan (right) | Passes (simulated) | Sends Right |
| Gesture | Thumb button: Pan: Pan (up) | Passes (simulated) | Sends Up |
| Gesture | Thumb button: Pan: Pan (down) | Passes (simulated) | Sends Down |
| Gesture | Thumb button: Pan: Middle button (click) | Passes (simulated) | Sends Middle click |
| Gesture | Thumb button: Arrange windows: Snap left (left) | Passes (simulated) | Sends Fn+Control+Left |
| Gesture | Thumb button: Arrange windows: Snap right (right) | Passes (simulated) | Sends Fn+Control+Right |
| Gesture | Thumb button: Arrange windows: Maximize window (up) | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Thumb button: Arrange windows: Minimize window (down) | Passes (simulated) | Sends Command+M |
| Gesture | Thumb button: Arrange windows: Switch application (click) | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: Custom direction: Task view | Passes (simulated) | Sends Control+Up |
| Gesture | Thumb button: Custom direction: Show/hide desktop | Passes (simulated) | Sends F11 |
| Gesture | Thumb button: Custom direction: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Gesture | Thumb button: Custom direction: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Gesture | Thumb button: Custom direction: Switch application | Passes (simulated) | Sends Command+Tab |
| Gesture | Thumb button: Custom direction: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Gesture | Thumb button: Custom direction: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Gesture | Thumb button: Custom direction: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Gesture | Thumb button: Custom direction: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Gesture | Thumb button: Custom direction: Advanced click | Passes (simulated) | Sends Left click |
| Gesture | Thumb button: Custom direction: Back | Passes (simulated) | Sends Command+[ |
| Gesture | Thumb button: Custom direction: Brightness down | Passes (simulated) | Sends Brightness down |
| Gesture | Thumb button: Custom direction: Brightness up | Passes (simulated) | Sends Brightness up |
| Gesture | Thumb button: Custom direction: Calculator | Passes (simulated) | Sends Calculator |
| Gesture | Thumb button: Custom direction: Change pointer speed | Not available | Not built on any system yet. |
| Gesture | Thumb button: Custom direction: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Gesture | Thumb button: Custom direction: Close window | Passes (simulated) | Sends Command+W |
| Gesture | Thumb button: Custom direction: Copy | Passes (simulated) | Sends Command+C |
| Gesture | Thumb button: Custom direction: Cut | Passes (simulated) | Sends Command+X |
| Gesture | Thumb button: Custom direction: Desktop left | Passes (simulated) | Sends Control+Left |
| Gesture | Thumb button: Custom direction: Desktop right | Passes (simulated) | Sends Control+Right |
| Gesture | Thumb button: Custom direction: Dictation | Not available | macOS does not let an app start Dictation. |
| Gesture | Thumb button: Custom direction: Do nothing | Passes (simulated) | Does nothing |
| Gesture | Thumb button: Custom direction: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Gesture | Thumb button: Custom direction: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Gesture | Thumb button: Custom direction: Forward | Passes (simulated) | Sends Command+] |
| Gesture | Thumb button: Custom direction: Input language | Passes (simulated) | Sends Control+Space |
| Gesture | Thumb button: Custom direction: Lock | Passes (simulated) | Sends Control+Command+Q |
| Gesture | Thumb button: Custom direction: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Gesture | Thumb button: Custom direction: Minimize window | Passes (simulated) | Sends Command+M |
| Gesture | Thumb button: Custom direction: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Gesture | Thumb button: Custom direction: New browser tab | Passes (simulated) | Sends Command+T |
| Gesture | Thumb button: Custom direction: Next | Passes (simulated) | Sends Next track |
| Gesture | Thumb button: Custom direction: Open application | Not available | Assign this to a button or key itself. |
| Gesture | Thumb button: Custom direction: Open file | Not available | Assign this to a button or key itself. |
| Gesture | Thumb button: Custom direction: Open folder | Not available | Assign this to a button or key itself. |
| Gesture | Thumb button: Custom direction: Open web page | Not available | Assign this to a button or key itself. |
| Gesture | Thumb button: Custom direction: Paste | Passes (simulated) | Sends Command+V |
| Gesture | Thumb button: Custom direction: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Gesture | Thumb button: Custom direction: Previous | Passes (simulated) | Sends Previous track |
| Gesture | Thumb button: Custom direction: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Gesture | Thumb button: Custom direction: Right Ctrl | Passes (simulated) | Sends Right Control |
| Gesture | Thumb button: Custom direction: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Gesture | Thumb button: Custom direction: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Gesture | Thumb button: Custom direction: Stop | Not available | macOS has no Stop media key. |
| Gesture | Thumb button: Custom direction: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Gesture | Thumb button: Custom direction: Undo | Passes (simulated) | Sends Command+Z |
| Gesture | Thumb button: Custom direction: Volume down | Passes (simulated) | Sends Volume down |
| Gesture | Thumb button: Custom direction: Volume up | Passes (simulated) | Sends Volume up |
| Gesture | Thumb button: Custom direction: Zoom in | Passes (simulated) | Sends Command+= |
| Gesture | Thumb button: Custom direction: Zoom out | Passes (simulated) | Sends Command+- |

</details>

<details>
<summary>Thumb wheel (7)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Thumb wheel | Thumb wheel: Horizontal scroll | Passes (simulated) | Sends sideways 720, then sideways -720 |
| Thumb wheel | Thumb wheel: Zoom in/out | Passes (simulated) | Sends Command+=, then Command+- |
| Thumb wheel | Thumb wheel: Volume up/down | Passes (simulated) | Sends Volume up, then Volume down |
| Thumb wheel | Thumb wheel: Navigate between tabs | Passes (simulated) | Sends Control+Tab, then Control+Shift+Tab |
| Thumb wheel | Thumb wheel: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Thumb wheel | Thumb wheel: Brightness up/down | Passes (simulated) | Sends Brightness up, then Brightness down |
| Thumb wheel | Thumb wheel: Do nothing | Passes (simulated) | Does nothing |

</details>

<details>
<summary>Keyboard key (1128)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Keyboard key | F1: Brightness down | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F1: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F1: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F1: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F1: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F1: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F1: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F1: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F1: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F1: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F1: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F1: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F1: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F1: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F1: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F1: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F1: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F1: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F1: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F1: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F1: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F1: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F1: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F1: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F1: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F1: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F1: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F1: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F1: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F1: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F1: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F1: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F1: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F1: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F1: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F1: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F1: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F1: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F1: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F1: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F1: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F1: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F1: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F1: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F1: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F1: Home | Passes (simulated) | Sends Home |
| Keyboard key | F1: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F1: End | Passes (simulated) | Sends End |
| Keyboard key | F1: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F2: Brightness up | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F2: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F2: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F2: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F2: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F2: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F2: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F2: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F2: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F2: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F2: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F2: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F2: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F2: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F2: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F2: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F2: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F2: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F2: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F2: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F2: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F2: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F2: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F2: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F2: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F2: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F2: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F2: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F2: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F2: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F2: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F2: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F2: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F2: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F2: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F2: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F2: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F2: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F2: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F2: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F2: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F2: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F2: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F2: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F2: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F2: Home | Passes (simulated) | Sends Home |
| Keyboard key | F2: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F2: End | Passes (simulated) | Sends End |
| Keyboard key | F2: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F3: Backlight down | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F3: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F3: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F3: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F3: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F3: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F3: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F3: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F3: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F3: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F3: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F3: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F3: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F3: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F3: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F3: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F3: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F3: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F3: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F3: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F3: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F3: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F3: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F3: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F3: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F3: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F3: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F3: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F3: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F3: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F3: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F3: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F3: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F3: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F3: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F3: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F3: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F3: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F3: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F3: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F3: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F3: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F3: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F3: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F3: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F3: Home | Passes (simulated) | Sends Home |
| Keyboard key | F3: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F3: End | Passes (simulated) | Sends End |
| Keyboard key | F3: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F4: Backlight up | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F4: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F4: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F4: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F4: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F4: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F4: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F4: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F4: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F4: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F4: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F4: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F4: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F4: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F4: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F4: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F4: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F4: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F4: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F4: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F4: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F4: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F4: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F4: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F4: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F4: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F4: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F4: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F4: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F4: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F4: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F4: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F4: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F4: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F4: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F4: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F4: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F4: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F4: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F4: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F4: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F4: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F4: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F4: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F4: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F4: Home | Passes (simulated) | Sends Home |
| Keyboard key | F4: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F4: End | Passes (simulated) | Sends End |
| Keyboard key | F4: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F5: Dictation | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F5: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F5: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F5: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F5: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F5: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F5: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F5: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F5: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F5: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F5: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F5: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F5: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F5: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F5: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F5: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F5: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F5: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F5: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F5: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F5: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F5: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F5: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F5: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F5: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F5: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F5: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F5: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F5: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F5: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F5: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F5: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F5: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F5: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F5: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F5: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F5: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F5: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F5: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F5: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F5: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F5: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F5: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F5: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F5: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F5: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F5: Home | Passes (simulated) | Sends Home |
| Keyboard key | F5: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F5: End | Passes (simulated) | Sends End |
| Keyboard key | F5: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F6: Emojis menu | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F6: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F6: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F6: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F6: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F6: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F6: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F6: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F6: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F6: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F6: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F6: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F6: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F6: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F6: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F6: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F6: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F6: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F6: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F6: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F6: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F6: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F6: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F6: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F6: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F6: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F6: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F6: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F6: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F6: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F6: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F6: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F6: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F6: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F6: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F6: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F6: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F6: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F6: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F6: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F6: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F6: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F6: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F6: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F6: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F6: Home | Passes (simulated) | Sends Home |
| Keyboard key | F6: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F6: End | Passes (simulated) | Sends End |
| Keyboard key | F6: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F7: Screenshot area | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F7: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F7: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F7: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F7: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F7: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F7: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F7: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F7: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F7: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F7: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F7: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F7: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F7: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F7: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F7: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F7: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F7: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F7: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F7: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F7: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F7: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F7: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F7: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F7: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F7: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F7: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F7: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F7: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F7: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F7: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F7: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F7: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F7: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F7: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F7: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F7: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F7: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F7: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F7: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F7: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F7: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F7: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F7: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F7: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F7: Home | Passes (simulated) | Sends Home |
| Keyboard key | F7: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F7: End | Passes (simulated) | Sends End |
| Keyboard key | F7: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F8: Mute/Unmute microphone | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F8: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F8: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F8: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F8: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F8: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F8: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F8: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F8: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F8: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F8: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F8: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F8: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F8: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F8: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F8: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F8: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F8: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F8: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F8: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F8: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F8: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F8: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F8: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F8: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F8: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F8: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F8: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F8: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F8: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F8: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F8: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F8: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F8: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F8: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F8: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F8: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F8: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F8: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F8: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F8: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F8: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F8: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F8: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F8: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F8: Home | Passes (simulated) | Sends Home |
| Keyboard key | F8: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F8: End | Passes (simulated) | Sends End |
| Keyboard key | F8: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F9: Previous | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F9: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F9: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F9: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F9: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F9: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F9: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F9: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F9: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F9: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F9: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F9: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F9: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F9: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F9: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F9: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F9: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F9: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F9: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F9: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F9: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F9: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F9: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F9: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F9: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F9: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F9: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F9: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F9: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F9: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F9: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F9: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F9: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F9: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F9: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F9: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F9: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F9: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F9: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F9: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F9: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F9: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F9: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F9: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F9: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F9: Home | Passes (simulated) | Sends Home |
| Keyboard key | F9: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F9: End | Passes (simulated) | Sends End |
| Keyboard key | F9: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F10: Play/Pause | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F10: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F10: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F10: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F10: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F10: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F10: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F10: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F10: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F10: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F10: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F10: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F10: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F10: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F10: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F10: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F10: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F10: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F10: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F10: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F10: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F10: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F10: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F10: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F10: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F10: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F10: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F10: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F10: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F10: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F10: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F10: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F10: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F10: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F10: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F10: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F10: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F10: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F10: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F10: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F10: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F10: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F10: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F10: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F10: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F10: Home | Passes (simulated) | Sends Home |
| Keyboard key | F10: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F10: End | Passes (simulated) | Sends End |
| Keyboard key | F10: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F11: Next | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F11: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F11: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F11: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F11: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F11: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F11: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F11: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F11: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F11: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F11: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F11: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F11: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F11: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F11: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F11: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F11: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F11: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F11: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F11: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F11: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F11: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F11: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F11: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F11: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F11: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | F11: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F11: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F11: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F11: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F11: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F11: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F11: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F11: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F11: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F11: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F11: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F11: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F11: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F11: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F11: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F11: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F11: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F11: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F11: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F11: Home | Passes (simulated) | Sends Home |
| Keyboard key | F11: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F11: End | Passes (simulated) | Sends End |
| Keyboard key | F11: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | F12: Mute/Unmute speaker | Left to the device | Left to the device, which does this itself. |
| Keyboard key | F12: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | F12: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | F12: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | F12: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | F12: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F12: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | F12: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | F12: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | F12: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | F12: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | F12: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | F12: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | F12: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | F12: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | F12: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | F12: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | F12: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | F12: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | F12: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F12: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | F12: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | F12: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | F12: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | F12: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | F12: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | F12: Next | Passes (simulated) | Sends Next track |
| Keyboard key | F12: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | F12: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | F12: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | F12: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | F12: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | F12: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | F12: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | F12: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | F12: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | F12: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | F12: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | F12: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | F12: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | F12: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F12: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | F12: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | F12: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | F12: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | F12: Home | Passes (simulated) | Sends Home |
| Keyboard key | F12: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | F12: End | Passes (simulated) | Sends End |
| Keyboard key | F12: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Volume down: Volume down | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Volume down: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Volume down: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Volume down: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Volume down: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Volume down: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Volume down: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Volume down: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Volume down: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Volume down: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Volume down: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Volume down: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Volume down: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Volume down: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Volume down: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Volume down: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Volume down: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Volume down: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Volume down: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Volume down: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Volume down: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Volume down: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Volume down: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Volume down: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Volume down: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Volume down: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Volume down: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Volume down: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Volume down: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Volume down: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Volume down: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Volume down: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Volume down: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Volume down: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Volume down: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Volume down: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Volume down: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Volume down: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Volume down: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Volume down: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Volume down: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Volume down: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Volume down: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Volume down: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Volume down: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Volume down: Home | Passes (simulated) | Sends Home |
| Keyboard key | Volume down: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Volume down: End | Passes (simulated) | Sends End |
| Keyboard key | Volume down: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Volume up: Volume up | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Volume up: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Volume up: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Volume up: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Volume up: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Volume up: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Volume up: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Volume up: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Volume up: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Volume up: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Volume up: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Volume up: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Volume up: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Volume up: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Volume up: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Volume up: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Volume up: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Volume up: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Volume up: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Volume up: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Volume up: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Volume up: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Volume up: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Volume up: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Volume up: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Volume up: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Volume up: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Volume up: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Volume up: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Volume up: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Volume up: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Volume up: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Volume up: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Volume up: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Volume up: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Volume up: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Volume up: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Volume up: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Volume up: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Volume up: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Volume up: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Volume up: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Volume up: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Volume up: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Volume up: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Volume up: Home | Passes (simulated) | Sends Home |
| Keyboard key | Volume up: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Volume up: End | Passes (simulated) | Sends End |
| Keyboard key | Volume up: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Calculator: Calculator | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Calculator: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Calculator: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Calculator: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Calculator: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Calculator: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Calculator: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Calculator: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Calculator: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Calculator: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Calculator: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Calculator: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Calculator: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Calculator: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Calculator: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Calculator: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Calculator: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Calculator: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Calculator: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Calculator: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Calculator: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Calculator: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Calculator: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Calculator: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Calculator: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Calculator: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Calculator: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Calculator: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Calculator: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Calculator: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Calculator: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Calculator: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Calculator: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Calculator: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Calculator: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Calculator: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Calculator: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Calculator: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Calculator: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Calculator: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Calculator: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Calculator: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Calculator: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Calculator: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Calculator: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Calculator: Home | Passes (simulated) | Sends Home |
| Keyboard key | Calculator: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Calculator: End | Passes (simulated) | Sends End |
| Keyboard key | Calculator: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Screenshot area: Screenshot area | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Screenshot area: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Screenshot area: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Screenshot area: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Screenshot area: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Screenshot area: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Screenshot area: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Screenshot area: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Screenshot area: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Screenshot area: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Screenshot area: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Screenshot area: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Screenshot area: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Screenshot area: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Screenshot area: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Screenshot area: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Screenshot area: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Screenshot area: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Screenshot area: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Screenshot area: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Screenshot area: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Screenshot area: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Screenshot area: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Screenshot area: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Screenshot area: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Screenshot area: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Screenshot area: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Screenshot area: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Screenshot area: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Screenshot area: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Screenshot area: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Screenshot area: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Screenshot area: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Screenshot area: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Screenshot area: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Screenshot area: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Screenshot area: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Screenshot area: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Screenshot area: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Screenshot area: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Screenshot area: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Screenshot area: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Screenshot area: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Screenshot area: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Screenshot area: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Screenshot area: Home | Passes (simulated) | Sends Home |
| Keyboard key | Screenshot area: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Screenshot area: End | Passes (simulated) | Sends End |
| Keyboard key | Screenshot area: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Context menu: Context menu | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Context menu: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Context menu: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Context menu: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Context menu: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Context menu: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Context menu: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Context menu: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Context menu: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Context menu: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Context menu: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Context menu: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Context menu: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Context menu: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Context menu: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Context menu: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Context menu: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Context menu: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Context menu: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Context menu: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Context menu: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Context menu: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Context menu: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Context menu: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Context menu: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Context menu: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Context menu: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Context menu: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Context menu: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Context menu: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Context menu: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Context menu: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Context menu: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Context menu: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Context menu: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Context menu: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Context menu: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Context menu: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Context menu: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Context menu: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Context menu: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Context menu: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Context menu: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Context menu: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Context menu: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Context menu: Home | Passes (simulated) | Sends Home |
| Keyboard key | Context menu: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Context menu: End | Passes (simulated) | Sends End |
| Keyboard key | Context menu: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Lock: Lock | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Lock: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Lock: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Lock: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Lock: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Lock: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Lock: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Lock: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Lock: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Lock: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Lock: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Lock: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Lock: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Lock: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Lock: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Lock: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Lock: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Lock: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Lock: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Lock: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Lock: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Lock: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Lock: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Lock: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Lock: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Lock: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Lock: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Lock: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Lock: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Lock: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Lock: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Lock: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Lock: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Lock: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Lock: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Lock: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Lock: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Lock: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Lock: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Lock: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Lock: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Lock: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Lock: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Lock: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Lock: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Lock: Home | Passes (simulated) | Sends Home |
| Keyboard key | Lock: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Lock: End | Passes (simulated) | Sends End |
| Keyboard key | Lock: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Insert: Insert | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Insert: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Insert: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Insert: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Insert: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Insert: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Insert: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Insert: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Insert: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Insert: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Insert: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Insert: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Insert: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Insert: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Insert: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Insert: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Insert: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Insert: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Insert: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Insert: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Insert: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Insert: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Insert: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Insert: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Insert: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Insert: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Insert: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Insert: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Insert: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Insert: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Insert: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Insert: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Insert: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Insert: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Insert: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Insert: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Insert: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Insert: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Insert: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Insert: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Insert: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Insert: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Insert: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Insert: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Insert: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Insert: Home | Passes (simulated) | Sends Home |
| Keyboard key | Insert: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Insert: End | Passes (simulated) | Sends End |
| Keyboard key | Insert: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Home: Home | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Home: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Home: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Home: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Home: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Home: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Home: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Home: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Home: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Home: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Home: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Home: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Home: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Home: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Home: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Home: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Home: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Home: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Home: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Home: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Home: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Home: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Home: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Home: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Home: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Home: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Home: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Home: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Home: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Home: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Home: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Home: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Home: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Home: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Home: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Home: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Home: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Home: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Home: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Home: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Home: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Home: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Home: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Home: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Home: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Home: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Home: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Home: End | Passes (simulated) | Sends End |
| Keyboard key | Home: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Page up: Page up | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Page up: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Page up: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Page up: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Page up: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Page up: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Page up: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Page up: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Page up: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Page up: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Page up: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Page up: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Page up: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Page up: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Page up: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Page up: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Page up: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Page up: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Page up: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Page up: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Page up: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Page up: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Page up: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Page up: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Page up: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Page up: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Page up: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Page up: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Page up: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Page up: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Page up: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Page up: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Page up: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Page up: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Page up: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Page up: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Page up: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Page up: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Page up: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Page up: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Page up: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Page up: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Page up: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Page up: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Page up: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Page up: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Page up: Home | Passes (simulated) | Sends Home |
| Keyboard key | Page up: End | Passes (simulated) | Sends End |
| Keyboard key | Page up: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | End: End | Left to the device | Left to the device, which does this itself. |
| Keyboard key | End: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | End: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | End: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | End: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | End: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | End: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | End: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | End: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | End: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | End: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | End: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | End: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | End: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | End: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | End: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | End: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | End: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | End: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | End: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | End: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | End: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | End: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | End: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | End: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | End: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | End: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | End: Next | Passes (simulated) | Sends Next track |
| Keyboard key | End: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | End: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | End: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | End: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | End: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | End: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | End: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | End: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | End: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | End: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | End: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | End: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | End: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | End: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | End: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | End: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | End: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | End: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | End: Home | Passes (simulated) | Sends Home |
| Keyboard key | End: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | End: Page down | Passes (simulated) | Sends Page Down |
| Keyboard key | Page down: Page down | Left to the device | Left to the device, which does this itself. |
| Keyboard key | Page down: Keyboard shortcut | Passes (simulated) | Sends Shift+Command+A |
| Keyboard key | Page down: Show Actions Ring | Passes (simulated) | Asks for the Actions Ring |
| Keyboard key | Page down: Task view | Passes (simulated) | Sends Control+Up |
| Keyboard key | Page down: Show/hide desktop | Passes (simulated) | Sends F11 |
| Keyboard key | Page down: Screen capture | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Page down: Print screen | Passes (simulated) | Sends Command+Shift+3 |
| Keyboard key | Page down: Switch application | Passes (simulated) | Sends Command+Tab |
| Keyboard key | Page down: Advanced click | Passes (simulated) | Sends Left click |
| Keyboard key | Page down: Back | Passes (simulated) | Sends Command+[ |
| Keyboard key | Page down: Brightness down | Passes (simulated) | Sends Brightness down |
| Keyboard key | Page down: Brightness up | Passes (simulated) | Sends Brightness up |
| Keyboard key | Page down: Calculator | Passes (simulated) | Sends Calculator |
| Keyboard key | Page down: Close window | Passes (simulated) | Sends Command+W |
| Keyboard key | Page down: Copy | Passes (simulated) | Sends Command+C |
| Keyboard key | Page down: Cut | Passes (simulated) | Sends Command+X |
| Keyboard key | Page down: Desktop left | Passes (simulated) | Sends Control+Left |
| Keyboard key | Page down: Desktop right | Passes (simulated) | Sends Control+Right |
| Keyboard key | Page down: Do nothing | Passes (simulated) | Does nothing |
| Keyboard key | Page down: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Page down: Emojis menu | Passes (simulated) | Sends Control+Command+Space |
| Keyboard key | Page down: Forward | Passes (simulated) | Sends Command+] |
| Keyboard key | Page down: Lock | Passes (simulated) | Sends Control+Command+Q |
| Keyboard key | Page down: Maximize window | Passes (simulated) | Sends Fn+Control+F |
| Keyboard key | Page down: Minimize window | Passes (simulated) | Sends Command+M |
| Keyboard key | Page down: Mute/Unmute speaker | Passes (simulated) | Sends Mute |
| Keyboard key | Page down: New browser tab | Passes (simulated) | Sends Command+T |
| Keyboard key | Page down: Next | Passes (simulated) | Sends Next track |
| Keyboard key | Page down: Paste | Passes (simulated) | Sends Command+V |
| Keyboard key | Page down: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Keyboard key | Page down: Previous | Passes (simulated) | Sends Previous track |
| Keyboard key | Page down: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Keyboard key | Page down: Right Ctrl | Passes (simulated) | Sends Right Control |
| Keyboard key | Page down: Screenshot area | Passes (simulated) | Sends Command+Shift+4 |
| Keyboard key | Page down: Stop | Not available | macOS has no Stop media key. |
| Keyboard key | Page down: Home folder | Passes (simulated) | run /usr/bin/open ~ |
| Keyboard key | Page down: Undo | Passes (simulated) | Sends Command+Z |
| Keyboard key | Page down: Volume down | Passes (simulated) | Sends Volume down |
| Keyboard key | Page down: Volume up | Passes (simulated) | Sends Volume up |
| Keyboard key | Page down: Zoom in | Passes (simulated) | Sends Command+= |
| Keyboard key | Page down: Zoom out | Passes (simulated) | Sends Command+- |
| Keyboard key | Page down: Backlight down | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Page down: Backlight up | Passes (simulated) | Tells the keyboard to change its backlight |
| Keyboard key | Page down: Context menu | Passes (simulated) | Sends Right click |
| Keyboard key | Page down: Mute/Unmute microphone | Passes (simulated) | run /usr/bin/osascript -e if input volume of (get volume settings) is 0 then; set volume input volume 75; else; set volume input volume 0; end if |
| Keyboard key | Page down: Insert | Not available | Mac applications have no Insert key. |
| Keyboard key | Page down: Home | Passes (simulated) | Sends Home |
| Keyboard key | Page down: Page up | Passes (simulated) | Sends Page Up |
| Keyboard key | Page down: End | Passes (simulated) | Sends End |

</details>

<details>
<summary>Scrolling and pointer (10)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Scrolling and pointer | Mouse: Pointer speed | Passes (simulated) | Writes 2800 DPI to the mouse |
| Scrolling and pointer | Mouse: SmartShift off | Passes (simulated) | Writes mode 2, threshold 255 to the mouse |
| Scrolling and pointer | Mouse: SmartShift sensitivity | Passes (simulated) | Writes mode 2, threshold 35 to the mouse |
| Scrolling and pointer | Mouse: Wheel mode: free spin | Passes (simulated) | Writes mode 1, threshold 11 to the mouse |
| Scrolling and pointer | Mouse: Scroll direction inverted | Passes (simulated) | A notch scrolls -120 (120 is one notch) |
| Scrolling and pointer | Mouse: Wheel speed | Passes (simulated) | A notch scrolls 434 (120 is one notch) |
| Scrolling and pointer | Mouse: Acceleration | Passes (simulated) | A notch scrolls 480 (120 is one notch) |
| Scrolling and pointer | Mouse: Smooth scrolling off | Passes (simulated) | A notch scrolls 480 (120 is one notch) |
| Scrolling and pointer | Mouse: Thumb wheel speed | Passes (simulated) | A turn of 240 sends Command+=, Command+= |
| Scrolling and pointer | Mouse: Thumb wheel direction inverted | Passes (simulated) | A turn of 240 sends Command+= |

</details>

<details>
<summary>Actions Ring item (40)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Actions Ring item | Actions Ring: System Volume | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Toggle Mute | Passes (simulated) | Sends Mute |
| Actions Ring item | Actions Ring: Volume Up | Passes (simulated) | Sends Volume up |
| Actions Ring item | Actions Ring: Volume Down | Passes (simulated) | Sends Volume down |
| Actions Ring item | Actions Ring: Play/Pause | Passes (simulated) | Sends Play/Pause |
| Actions Ring item | Actions Ring: Next Track | Passes (simulated) | Sends Next track |
| Actions Ring item | Actions Ring: Previous Track | Passes (simulated) | Sends Previous track |
| Actions Ring item | Actions Ring: Stop | Not available | macOS has no way to do it. It can still be chosen. |
| Actions Ring item | Actions Ring: Play Sound | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: File Manager | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Tactile | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Open application | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Open web page | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Desktop left | Passes (simulated) | Sends Control+Left |
| Actions Ring item | Actions Ring: Desktop right | Passes (simulated) | Sends Control+Right |
| Actions Ring item | Actions Ring: Task view | Passes (simulated) | Sends Control+Up |
| Actions Ring item | Actions Ring: Show desktop | Passes (simulated) | Sends F11 |
| Actions Ring item | Actions Ring: New Note | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Screenshot | Passes (simulated) | Sends Command+Shift+4 |
| Actions Ring item | Actions Ring: Emoji | Passes (simulated) | Sends Control+Command+Space |
| Actions Ring item | Actions Ring: Calculator | Passes (simulated) | Sends Calculator |
| Actions Ring item | Actions Ring: Explore AI | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Lock Screen | Passes (simulated) | Sends Control+Command+Q |
| Actions Ring item | Actions Ring: Sleep | Needs a hand check | Opens a program, writes a file or sleeps the Mac, so it was not run. |
| Actions Ring item | Actions Ring: Left click | Passes (simulated) | Sends Left click down, then Left click up |
| Actions Ring item | Actions Ring: Middle click | Passes (simulated) | Sends Middle click down, then Middle click up |
| Actions Ring item | Actions Ring: Right click | Passes (simulated) | Sends Right click down, then Right click up |
| Actions Ring item | Actions Ring: Copy | Passes (simulated) | Sends Command+C |
| Actions Ring item | Actions Ring: Cut | Passes (simulated) | Sends Command+X |
| Actions Ring item | Actions Ring: Paste | Passes (simulated) | Sends Command+V |
| Actions Ring item | Actions Ring: Undo | Passes (simulated) | Sends Command+Z |
| Actions Ring item | Actions Ring: Redo | Passes (simulated) | Sends Command+Shift+Z |
| Actions Ring item | Actions Ring: Clock | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Date | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Battery | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: CPU usage | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Keyboard shortcut | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Run command | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Switch Profile | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |
| Actions Ring item | Actions Ring: Folder | Not available | Needs a setting or widget the ring lacks, on any system. It can still be chosen. |

</details>

<details>
<summary>Home (2)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Home | Both devices with their battery | Passes (in the app) |  |
| Home | First-start tour | Passes (in the app) | Can be skipped |

</details>

<details>
<summary>Mouse buttons screen (271)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Mouse buttons screen | Wheel button: list opens | Passes (in the app) | 55 actions, 7 greyed out |
| Mouse buttons screen | Wheel button: Middle button | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Shift wheel mode | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Advanced click | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Back | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Forward | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: New browser tab | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Zoom in | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Zoom out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Task view | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Show/hide desktop | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse buttons screen | Wheel button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse buttons screen | Wheel button: Close window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Desktop left | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Desktop right | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Maximize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Minimize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Switch application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Copy | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Cut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Paste | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Redo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Right Ctrl | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Undo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Spotlight Effects | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse buttons screen | Wheel button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse buttons screen | Wheel button: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Input language | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Open application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Open file | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Wheel button: Open web page | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Show Actions Ring | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Calculator | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Emoji | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Emojis menu | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Lock | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Open folder | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Wheel button: Print screen | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Screen capture | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Screenshot area | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Home folder | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Brightness down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Brightness up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse buttons screen | Wheel button: Mute/Unmute speaker | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Next | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Play/Pause | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Previous | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse buttons screen | Wheel button: Stop | Not available | macOS has no Stop media key. |
| Mouse buttons screen | Wheel button: Volume down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Wheel button: Volume up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: list opens | Passes (in the app) | 54 actions, 7 greyed out |
| Mouse buttons screen | Top button: Shift wheel mode | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Middle button | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Advanced click | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Back | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Forward | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: New browser tab | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Zoom in | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Zoom out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Task view | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse buttons screen | Top button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse buttons screen | Top button: Close window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Desktop left | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Desktop right | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Maximize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Minimize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Switch application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Screen capture | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Print screen | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Show Actions Ring | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Calculator | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Emoji | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Emojis menu | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Lock | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Open folder | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Top button: Screenshot area | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Home folder | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Copy | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Cut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Paste | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Redo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Right Ctrl | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Undo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Spotlight Effects | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse buttons screen | Top button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse buttons screen | Top button: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Input language | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Open application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Open file | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Top button: Open web page | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Brightness down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Brightness up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse buttons screen | Top button: Mute/Unmute speaker | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Next | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Play/Pause | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Previous | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse buttons screen | Top button: Stop | Not available | macOS has no Stop media key. |
| Mouse buttons screen | Top button: Volume down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Top button: Volume up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: list opens | Passes (in the app) | 51 actions, 7 greyed out |
| Mouse buttons screen | Forward button: Forward | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Advanced click | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Back | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: New browser tab | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Zoom in | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Zoom out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Paste | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Redo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Copy | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Cut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Right Ctrl | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Undo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Volume up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Brightness down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Brightness up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse buttons screen | Forward button: Mute/Unmute speaker | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Next | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Play/Pause | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Previous | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse buttons screen | Forward button: Stop | Not available | macOS has no Stop media key. |
| Mouse buttons screen | Forward button: Volume down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Spotlight Effects | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse buttons screen | Forward button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse buttons screen | Forward button: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Input language | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Open application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Open file | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Forward button: Open web page | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Show Actions Ring | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Calculator | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Emoji | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Emojis menu | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Lock | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Open folder | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Forward button: Print screen | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Screen capture | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Screenshot area | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Home folder | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse buttons screen | Forward button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse buttons screen | Forward button: Close window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Desktop left | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Desktop right | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Maximize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Minimize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Forward button: Switch application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: list opens | Passes (in the app) | 51 actions, 7 greyed out |
| Mouse buttons screen | Back button: Back | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Advanced click | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Forward | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: New browser tab | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Zoom in | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Zoom out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Copy | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Undo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Cut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Paste | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Redo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Right Ctrl | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Volume down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Brightness down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Brightness up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse buttons screen | Back button: Mute/Unmute speaker | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Next | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Play/Pause | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Previous | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse buttons screen | Back button: Stop | Not available | macOS has no Stop media key. |
| Mouse buttons screen | Back button: Volume up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Spotlight Effects | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse buttons screen | Back button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse buttons screen | Back button: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Input language | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Open application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Open file | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Back button: Open web page | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Show Actions Ring | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Calculator | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Emoji | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Emojis menu | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Lock | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Open folder | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Back button: Print screen | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Screen capture | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Screenshot area | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Home folder | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse buttons screen | Back button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse buttons screen | Back button: Close window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Desktop left | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Desktop right | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Maximize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Minimize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Back button: Switch application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: list opens | Passes (in the app) | 51 actions, 7 greyed out |
| Mouse buttons screen | Thumb button: Advanced click | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Back | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Forward | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: New browser tab | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Zoom in | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Zoom out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Copy | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Cut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Paste | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Redo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Right Ctrl | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Undo | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Spotlight Effects | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Notifications | Not available | macOS has no shortcut for Notification Centre that an app can send. |
| Mouse buttons screen | Thumb button: Change pointer speed | Not available | Not built on any system yet. |
| Mouse buttons screen | Thumb button: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Input language | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Open application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Open file | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Thumb button: Open web page | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Show Actions Ring | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Calculator | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Emoji | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Emojis menu | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Lock | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Open folder | Passes (in the app) | The Choose button is there; the system dialog needs a hand check |
| Mouse buttons screen | Thumb button: Print screen | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Screen capture | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Screenshot area | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Home folder | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Add desktop | Not available | macOS has no shortcut that adds a desktop. |
| Mouse buttons screen | Thumb button: Close desktop | Not available | macOS has no shortcut that closes a desktop. |
| Mouse buttons screen | Thumb button: Close window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Desktop left | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Desktop right | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Maximize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Minimize window | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Switch application | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Brightness down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Brightness up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Dictation | Not available | macOS does not let an app start Dictation. |
| Mouse buttons screen | Thumb button: Mute/Unmute speaker | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Next | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Play/Pause | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Previous | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Set screen brightness | Not available | Use Brightness up and down: a fixed level is not built on any system yet. |
| Mouse buttons screen | Thumb button: Stop | Not available | macOS has no Stop media key. |
| Mouse buttons screen | Thumb button: Volume down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb button: Volume up | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: list opens | Passes (in the app) | 7 actions, 0 greyed out |
| Mouse buttons screen | Thumb wheel: Horizontal scroll | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Zoom in/out | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Navigate between tabs | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Volume up/down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Brightness up/down | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Keyboard shortcut | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Thumb wheel: Do nothing | Passes (in the app) | The choice reaches the helper |
| Mouse buttons screen | Shortcuts are shown with Mac key names | Passes (in the app) |  |

</details>

<details>
<summary>Gestures (8)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Gestures | Preset: Virtual desktops | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: Media controls | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: Window management | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: App navigation | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: Zoom / Rotate | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: Pan | Passes (in the app) | All five movements reach the helper |
| Gestures | Preset: Arrange windows | Passes (in the app) | All five movements reach the helper |
| Gestures | Custom direction | Passes (in the app) |  |

</details>

<details>
<summary>Keys screen (24)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Keys screen | Remappable keys are shown | Passes (in the app) | 23 keys, none greyed |
| Keys screen | Key f1: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f2: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f3: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f4: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f5: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f6: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f7: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f8: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f9: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f10: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f11: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key f12: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key light: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key volume-up: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key top1: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key top2: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key top3: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key top4: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key insert: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key home: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key page-up: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key end: set to the Actions Ring and back | Passes (in the app) |  |
| Keys screen | Key page-down: set to the Actions Ring and back | Passes (in the app) |  |

</details>

<details>
<summary>Scroll screen (10)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Scroll screen | Pointer speed 80% | Passes (in the app) |  |
| Scroll screen | Wheel speed 90% | Passes (in the app) |  |
| Scroll screen | Acceleration off | Passes (in the app) |  |
| Scroll screen | Direction inverted | Passes (in the app) |  |
| Scroll screen | Smooth scrolling off | Passes (in the app) |  |
| Scroll screen | SmartShift sensitivity 30% | Passes (in the app) |  |
| Scroll screen | SmartShift off | Passes (in the app) |  |
| Scroll screen | Free spin | Passes (in the app) |  |
| Scroll screen | Thumb wheel inverted | Passes (in the app) |  |
| Scroll screen | Thumb wheel speed 80% | Passes (in the app) |  |

</details>

<details>
<summary>Light screen (6)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Light screen | Brightness level | Passes (in the app) |  |
| Light screen | Automatic brightness | Passes (in the app) |  |
| Light screen | Effect | Passes (in the app) |  |
| Light screen | Battery saving | Passes (in the app) |  |
| Light screen | Turn off after | Passes (in the app) |  |
| Light screen | Backlighting off | Passes (in the app) |  |

</details>

<details>
<summary>Easy-Switch screen (1)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Easy-Switch screen | Channels and their computers | Passes (in the app) |  |

</details>

<details>
<summary>Keyboard settings (4)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Keyboard settings | Standard F keys | Passes (in the app) |  |
| Keyboard settings | OS layout switch is named for this system | Passes (in the app) |  |
| Keyboard settings | Serial number can be copied | Passes (in the app) | The button is there; copying needs a hand check |
| Keyboard settings | Disable keys | Passes (in the app) |  |

</details>

<details>
<summary>Flow (2)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Flow | Add a computer (pretend engine) | Passes (in the app) | This computerAnother computerSearching…CancelOpen Tactile on the other computer, |
| Flow | Sharing and crossing between two computers | Needs a hand check | Needs a second computer; Flow has not been written or tried for macOS. |

</details>

<details>
<summary>App profiles (2)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| App profiles | Application list | Passes (in the app) | 88 applications, 88 with icons |
| App profiles | Search, add and remove | Passes (in the app) |  |

</details>

<details>
<summary>Ring editor (8)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Ring editor | Put an action in a slot, undo and redo | Passes (in the app) |  |
| Ring editor | Remove an action | Passes (in the app) |  |
| Ring editor | Every item is listed, and greyed ones say why | Passes (in the app) | 41 items |
| Ring editor | Size | Passes (in the app) |  |
| Ring editor | Keyboard shortcut is registered with macOS | Passes (in the app) | Control + Option + Command + 9 accepted |
| Ring editor | Try the ring | Passes (in the app) | Play/Pause, Emoji, Calculator, Lock Screen, Toggle Mute, Copy, File Manager |
| Ring editor | Ring for an application | Passes (in the app) |  |
| Ring editor | Export and import of a ring | Needs a hand check | Uses system file dialogs; the file format has unit tests. |

</details>

<details>
<summary>App settings (6)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| App settings | Language | Passes (in the app) |  |
| App settings | Theme and Home view | Passes (in the app) |  |
| App settings | Keyboard layout | Passes (in the app) |  |
| App settings | Start in background at sign-in | Passes (in the app) |  |
| App settings | Notification switches | Passes (in the app) |  |
| App settings | Backup and restore | Needs a hand check | Uses system file dialogs; reading and writing have unit tests. |

</details>

<details>
<summary>Add Device (2)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Add Device | Pair through a receiver | Passes (in the app) | No device was paired |
| Add Device | Bluetooth opens the system settings | Needs a hand check | Opens System Settings; what is opened has a unit test. |

</details>

<details>
<summary>Window (1)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Window | Close hides, and the app keeps running | Passes (in the app) |  |

</details>

<details>
<summary>Real input (7)</summary>

| Area | What | Result | Detail |
| --- | --- | --- | --- |
| Real input | Copy (Command+C) | Passes (real input) | caught (kind, code, flags): [(12, 55, 1048576), (10, 8, 1048576), (11, 8, 1048576), (12, 55, 0)] |
| Real input | Paste (Command+V) | Passes (real input) | caught (kind, code, flags): [(12, 55, 1048576), (10, 9, 1048576), (11, 9, 1048576), (12, 55, 0)] |
| Real input | A letter | Passes (real input) | caught (kind, code, flags): [(10, 0, 0), (11, 0, 0)] |
| Real input | Volume up | Passes (real input) | caught (kind, code, flags): [(14, 0, 0), (14, 0, 0)] |
| Real input | Volume down | Passes (real input) | caught (kind, code, flags): [(14, 0, 0), (14, 0, 0)] |
| Real input | Middle click | Passes (real input) | caught (kind, code, flags): [(25, 2, 0), (26, 2, 0)] |
| Real input | Scroll | Passes (real input) | caught (kind, code, flags): [(22, 0, 0)] |

</details>
