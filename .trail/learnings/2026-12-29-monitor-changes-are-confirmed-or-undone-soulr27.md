---
title: Monitor changes are confirmed or undone by the computer being changed
author: Soulr27
date: 2026-12-29
branch: feature/flow-share
cost: { minutes: 29, tokens: 143585 }
id: l-7110530e
scope: repo
status: active
src: agent
---

## Decided
A monitor move or turn is written to that computer's own display settings and goes back after 17 s unless kept, because a bad layout can leave no usable screen. The computer being changed runs that timer itself, otherwise a dropped link would leave it stuck.
Linux uses kscreen-doctor (KDE only). Windows goes through PowerShell and user32 rather than the Rust helper, because it could not be compiled here and a mistake in Rust would break the whole Windows build.
In the code: electron/flow-engine/arranger.ts and monitors.ts.
## Watch out
Soulr27 confirmed a real monitor move on KDE. Turning a real monitor, the other computer's monitors and all of the Windows script were not tried, because only the Linux machine was at hand.
