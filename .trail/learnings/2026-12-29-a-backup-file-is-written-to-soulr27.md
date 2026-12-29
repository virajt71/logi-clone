---
title: "A backup file is written to be read and edited, and restore takes only the parts chosen"
author: Soulr27
date: 2026-12-29
branch: fix/readable-backup
cost: { minutes: 18, tokens: 120513 }
id: l-d90dd4d9
scope: repo
status: active
src: agent
touches:
  - src/store/backup.ts
---

## Decided
The backup lists every button, key and ring slot with its action, because the earlier file held only saved store text with changes from the defaults, so nobody could see what a key did. Entries chosen by hand are marked "set": restoring a default as a stored entry would otherwise change behaviour, since a stored thumb wheel entry diverts the wheel even at its default.
The keyboard's light and its F-key and layout settings are written to the keyboard on restore, otherwise what it reports would overwrite the restored light.
Flow pairing and monitor arrangement stay out, because they belong to one computer.
In the code: src/store/backup.ts, version 2; version 1 files still load.
## Watch out
A new setting is not in the backup until it is added to both the writer and the reader there.
