# hidpp-helper

Device process for logi-clone. It talks HID++ to Logitech devices, grabs a Logitech mouse through evdev when a
button or wheel is remapped, and injects actions through uinput. Electron speaks to it in JSON lines over stdio.

On Windows nothing is grabbed: see `docs/design/windows.md`. Code for one system is in `src/platform/`; the Windows mouse
settings are in `src/hidpp/mouse.rs`.

Adapted from mouser-rs (MIT, see `LICENSE`), branch `new_interagation`, commit `b8b47eb`:
`src/hidpp/` and the mouse hook, key injection, gesture and thumb-wheel logic.

Changes from the original:
- every reply and event is matched to its device slot, and all slots behind a receiver are probed;
- nothing is diverted or grabbed until a setting asks for it, and both are undone on exit;
- backlight writes use the set function (the original sent the get function);
- the virtual input device must exist before the mouse is grabbed.

`cargo test -- --ignored --test-threads=1` drives the remapping with a made-up mouse (needs `/dev/uinput`).

`hidpp-helper --probe` prints the connected devices and their current settings without writing anything.

`hidpp-helper --tray <name>` is separate from the above: it shows the app's tray icon (with `ksni`), prints `{"type":"open"}` or `{"type":"exit"}` for a menu choice, and leaves when its input closes.

Keyboards (`src/hidpp/keyboard.rs`): backlight, Easy-Switch channel names and serial number are reported with the device; keys with a HID++ control are diverted only while remapped, and Insert, Home, End and Page up/down are remapped by taking over the keyboard's input node while one of them is.

A backlight change is stored, the effect is also started outright, and the result is read back: the request fails if the keyboard does not report it. Keys listed in `keyboard.disabled` are switched off in the keyboard itself (0x4521) and written again when it reconnects.

Changes asked for while the helper is busy are merged and written once, the latest winning. A change's first request is sent again every 250 ms: an MX Mechanical left alone for a few seconds takes up to a second to wake and drops what arrives meanwhile. A `ring` message names the button or key that asked for it.

Each device has a thread of its own (`src/engine/worker.rs`); the engine loop routes events and requests and never waits on a device. A device that answers nothing for about a minute has its node opened again, after 2 s and then twice as long, up to 60 s. A setting that does not take is tried again after 1, 3, 9 and 27 s and then reported.

`HIDPP_RECORD=<file>` writes every report sent and received to a file that tests can play back. It holds serial numbers and computer names, so remove them before sharing it.

