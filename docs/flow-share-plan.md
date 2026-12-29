# Flow sharing and display arrangement

Branch `feature/flow-share`. Planned 2026-12-29. All four steps are built. Monitors have been moved on Linux and Windows; sharing has been tried with the Linux
clipboard and in tests, not yet between two computers or on Windows.

## Decisions

- **Clipboard:** every copy is sent to the paired computers as it is made. Passwords are not sent.
- **Files and folders:** copy on one computer, paste on the other; sent when the pointer crosses over, of any size the
  disk has room for. No dragging across the screen edge, send box or synced folder.
- **Displays:** any monitor of any paired computer can be moved, or turned between landscape and portrait (either way
  up), from either one, and the change is written to that computer's system settings.
- **Applying:** Apply, then confirm within 15 seconds, or the old arrangement comes back. The computer being changed
  runs the countdown itself, so it recovers even if the link drops.
- **Platforms:** Linux and Windows now; macOS and Android later. The messages between computers name no operating
  system's formats.

## Order of work

1. **Display arrangement.** Read and write monitor positions: `kscreen-doctor` on KDE, `SetDisplayConfig` in the
   helper on Windows. Other desktops show their monitors but cannot move them. Position and rotation only: resolution and
   scale stay as the system has them.
2. **Text clipboard**, with password exclusion and a switch to pause sharing.
3. **Pictures** on the clipboard.
4. **Files** by copy and paste.

## Passwords

A copy is skipped when whatever made it marks it as secret:

| System | Mark |
|---|---|
| Linux | `x-kde-passwordManagerHint` among the offered types |
| Windows | `ExcludeClipboardContentFromMonitorProcessing`, or `CanIncludeInClipboardHistory` set to 0 |
| macOS | `org.nspasteboard.ConcealedType` |
| Android | the clip's sensitive flag |

**A password without the mark cannot be told apart from other text**, for example one copied from a web page, a
document or a terminal. It will be sent. The pause switch is the way to stop that.

## Transport

- Sharing goes over its own connection, pinned to the same certificate as Flow, so that a large file never delays a
  pointer crossing. The present link also refuses messages over 64 KB.
- Content is sent in chunks with its type (`text/plain`, `image/png`, files with name and size). Each side says what
  it can accept, so an older version or a phone takes only what it understands.
- Only paired computers. Received names are stripped of paths, files land in a cache folder and are never run.
- Text and pictures are limited to 100 MB, as they are held in memory.

## To check before relying on it

- Linux needs `wl-clipboard` for watching the clipboard, seeing the password mark and handling files. Whether it can
  watch in the background on this KDE version has not been tried (the package is not installed).
- Windows clipboard and display code cannot be run from the Linux machine; it needs trying on Soul-Reaper.
- There is no macOS or Android app yet, so nothing for them can be tested.
