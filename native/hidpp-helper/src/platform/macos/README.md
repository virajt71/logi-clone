# macOS (not started)

Add `mod.rs` here with the modules the other systems have, then select it in `../mod.rs`:

- `hook`: remaps keyboard keys (`Hook`, `keyboards`, `mice`, using `crate::rules`)
- `inject`: types keys and clicks
- `transport`: opens the HID device
- `focus`: reports the application in front, as `windows/focus.rs` does

`keys.rs`, `actions.rs` and `hidpp/` also hold `cfg` blocks that need a macOS branch.
