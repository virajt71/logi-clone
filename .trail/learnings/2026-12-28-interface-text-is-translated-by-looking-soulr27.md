---
title: "Interface text is translated by looking up the English sentence, so saved names stay English"
author: Soulr27
date: 2026-12-28
branch: feature/flow
cost: { minutes: 12, tokens: 196189 }
id: l-6e786df1
scope: repo
status: active
src: agent
touches:
  - src/components/Badge.tsx
  - src/components/ErrorBoundary.tsx
  - src/components/WindowControls.tsx
  - src/components/controls.tsx
  - src/components/settings.tsx
  - src/i18n/index.test.ts
  - src/i18n/index.ts
  - src/i18n/lang/en.txt
  - src/main.tsx
  - src/profilePackage.ts
---

## Decided
The English text stays in the code and is what gets saved and compared; it is translated only where it is shown. Each language is a numbered list matching the English one, and a language appears in the picker only once its file exists.
In the code: src/i18n/index.ts, src/i18n/lang/*.txt, t().
## Watch out
Action, section and ring names double as identifiers, so never pass them through t() before storing or comparing. Messages built in the main process (tray menu, Flow and helper errors) are still English.
A new on-screen string needs a new numbered line at the end of en.txt, then the same number in the other files; inserting in the middle shifts every translation.
