# twindesk-re

Reverse-engineering notes for TwinDesk 3.3.5 (own machines, own LAN only).
Windows PC = Machine A. Ubuntu 192.168.50.16 = Machine B.

Layout (filled as phases complete):
- `phase1-static-recon.md`: install, stack, services, autostart, config (done for Windows).
- `scripts/ubuntu-phase1.sh`: read-only recon commands for Machine B.
- `captures/`, `scripts/`, `dissector/`: later phases.

Rule: nothing here modifies TwinDesk binaries, installs drivers, or intercepts TLS without asking first.
Do not commit `pairing.json`, `device.json` or any identity/key file from the TwinDesk data dir.
