#!/usr/bin/env bash
# Phase 1 + early Phase 2 recon for Machine B (Ubuntu 192.168.50.16). Read-only.
# Usage: bash ubuntu-phase1.sh 2>&1 | tee ubuntu-phase1.txt
set -u
echo "== OS =="; lsb_release -a 2>/dev/null; uname -r; echo "session: ${XDG_SESSION_TYPE:-?}"
echo "== package =="; dpkg -l | grep -i -E 'twin|macshare'; dpkg -L twindesk 2>/dev/null | head -80
echo "== other install forms =="; ls -d /opt/TwinDesk /opt/twindesk ~/.local/share/applications/*twin* /usr/share/applications/*twin* 2>/dev/null; snap list 2>/dev/null | grep -i twin; flatpak list 2>/dev/null | grep -i twin
echo "== processes =="; ps aux | grep -i -E 'twin|macshare' | grep -v grep
echo "== systemd =="; systemctl list-units --all | grep -i -E 'twin|macshare'; systemctl --user list-units --all | grep -i -E 'twin|macshare'; ls ~/.config/autostart 2>/dev/null
echo "== stack =="; BIN=$(readlink -f "$(command -v twindesk 2>/dev/null)" 2>/dev/null); echo "bin=$BIN"; [ -n "$BIN" ] && { file "$BIN"; ldd "$BIN" 2>/dev/null | head -30; }
find /opt /usr/lib /usr/share -maxdepth 4 \( -name app.asar -o -name package.json -o -name 'twindesk*' \) 2>/dev/null | grep -i -E 'twin|macshare' | head -40
echo "== config / logs =="; ls -la ~/.config/MacShare ~/.config/TwinDesk ~/.local/share/TwinDesk 2>/dev/null; ls -la ~/.config/MacShare/logs 2>/dev/null; ls /var/log | grep -i twin
echo "== sockets =="; ss -tulpn 2>/dev/null | grep -i -E 'twin|macshare|47800|47801|node|electron'
echo "== input injection =="; ls -l /dev/uinput /dev/input 2>/dev/null | head; id; getent group input uinput
for p in $(pgrep -f -i 'twin|macshare'); do echo "pid $p:"; ls -l /proc/$p/fd 2>/dev/null | grep -E 'uinput|/dev/input|socket' | head -5; done
echo "== DNS/external (10 s sample, needs sudo) =="; sudo timeout 10 tcpdump -ni any 'port 53 or port 5353' 2>/dev/null | head -40
