# macOS (preview)

`npm run dist:mac` builds an Apple silicon `dmg` with an ad-hoc signature, with the device helper in it. It needs Rust.

The helper finds devices, writes their settings and remaps buttons, wheels and keys. macOS asks for Input
Monitoring and Accessibility, and may ask again after each build, as the signature changes. None of it has been tried
on a real device; what each option does is in [macos-remapping.md](../../docs/reference/macos-remapping.md).

Without devices, `scripts/fake-helper.mjs` stands in for the helper:

```bash
TACTILE_HIDPP_HELPER="$PWD/scripts/fake-helper.mjs" FLOW_ENGINE=mock release/mac-arm64/Tactile.app/Contents/MacOS/Tactile
```

In a folder that iCloud syncs, such as Desktop, signing fails. Build elsewhere with
`npm run dist:mac -- -c.directories.output="$HOME/tactile-release"`.

Not started: Flow between computers, signing with a Developer ID and notarization.
