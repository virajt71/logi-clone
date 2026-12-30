# Reliability and architecture plan

**Status (2026-12-30): built** on `feature/reliability-plan`; not yet merged into `main`.

A slow, stuck or crashed part should never stall or silently break the rest, and every final failure should be visible.
The plan came from comparing this project with [OpenLogi](https://github.com/aprilnea/openlogi) and from reading the
code for retry and error handling.

## What was done

| Area | Change |
| --- | --- |
| Child programs | One restart policy with a growing delay (`electron/supervise.ts`) |
| Helper | One thread for each device; the engine loop never waits on a device |
| Stuck devices | Reopened after 2 s, doubling to 60 s; failed settings retried after 1, 3, 9 and 27 s |
| Visible failures | A "problems" channel from every part to the home screen |
| Saved files | Versioned; a file that cannot be read is kept aside, never overwritten |
| Actions | Those that cannot be done on this system are greyed |
| Flow | Redials a silent peer, retries a busy port, resends a failed transfer |
| Code | `engine.rs` and `network.ts` split into one file per job |
| Checks | CI on Linux and Windows, dependency audit, a recorder and replay for device traffic |

How it behaves is described in the [README](../../README.md#how-it-works) and the
[helper's README](../../native/hidpp-helper/README.md).

## Left to do

- Record real device traffic, remove serial numbers and names, and add replay tests.
- Review the machine translations of "Not available on this system".
