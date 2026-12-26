# hidpp-helper

Device process for logi-clone. It talks HID++ to Logitech devices, grabs a Logitech mouse through evdev when a
button or wheel is remapped, and injects actions through uinput. Electron speaks to it in JSON lines over stdio.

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
