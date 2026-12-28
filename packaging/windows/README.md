# Windows

`npm run dist:win` writes an installer and a portable exe to `release/`. electron-builder reads its settings from
`build` in `package.json`, and the icon from `assets/icon.ico`. Neither exe is signed.
