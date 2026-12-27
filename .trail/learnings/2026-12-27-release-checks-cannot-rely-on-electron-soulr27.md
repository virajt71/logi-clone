---
title: "Release checks cannot rely on Electron knowing it is packaged, and the app's internal name must stay"
author: Soulr27
date: 2026-12-27
branch: development
cost: { minutes: 13, tokens: 73701 }
id: l-81118fb2
scope: repo
status: active
src: agent
touches:
  - README.md
  - package.json
  - packaging/arch/PKGBUILD
  - tsconfig.electron.json
  - tsconfig.json
  - tsconfig.test.json
  - electron/main.ts
  - electron/navigation.test.ts
  - electron/navigation.ts
  - electron/ring/popup.ts
---

## Decided
The development server override is accepted only for this computer's address, because the Arch package runs on the system Electron, where `app.isPackaged` is false. The package name stays `logi-options-recreation`: it names the settings folder, so renaming it would leave saved profiles behind. Dependencies are pruned in `package()`, not `build()`, so that `check()` can run the tests.

In the code: `devServerUrl` in `electron/navigation.ts`, `packaging/arch/PKGBUILD`
