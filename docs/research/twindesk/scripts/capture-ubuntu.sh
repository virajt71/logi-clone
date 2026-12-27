#!/usr/bin/env bash
# Labeled capture on Machine B (Ubuntu). Usage: sudo bash capture-ubuntu.sh <label> [windows_ip] [seconds]
# Stop with Ctrl-C if seconds is omitted. Run at the same time as capture-win.ps1.
set -eu
LABEL=${1:?label}; WIN=${2:-192.168.50.16}; SECS=${3:-0}
OUT=~/twindesk-captures; mkdir -p "$OUT"
F="$OUT/ubuntu-$LABEL-$(date +%Y%m%d-%H%M%S).pcap"
echo "$(date -Is) START $LABEL -> $F"
if [ "$SECS" -gt 0 ]; then timeout "$SECS" tcpdump -i any -s0 -w "$F" "host $WIN or udp port 47801" || true
else tcpdump -i any -s0 -w "$F" "host $WIN or udp port 47801"; fi
echo "$(date -Is) STOP"; ls -l "$F"
