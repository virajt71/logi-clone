# Phase 2: runtime and network mapping, Windows

Observed unless marked (inferred). Source references are to `C:\Program Files\TwinDesk\resources\app\`.

## IP correction
`192.168.50.16` is **this Windows PC** (Wi-Fi, /24), not the Ubuntu box. The live session is
`192.168.50.16:49673 -> 192.168.50.19:47800`, so **Ubuntu is most likely 192.168.50.19** (inferred; confirm with `ip -4 a` on it).
All capture filters must use `.19` for the Ubuntu host. Note this PC is the *client* here (it dials out to the peer's 47800).

## Sockets (PID to role)
| Proto | Local | Process | Meaning |
|---|---|---|---|
| TCP | 0.0.0.0:47800 listen | main | WSS control channel; the host listens (`shared/protocol.js` PORT) |
| TCP | 192.168.50.16:49673 -> 192.168.50.19:47800 established | main | the live session to the peer |
| UDP | 0.0.0.0:47801 | main | discovery: beacons, probes, invites (`DISCOVERY_PORT`) |
| TCP | 0.0.0.0:58086 listen | node utility | not identified yet (see Open) |
| UDP | 0.0.0.0:62352 and [::]:62352 | macshare-winhelper | input lane (ephemeral, announced in `welcome`) |
No other TwinDesk sockets (no 5353 mDNS, no SSDP).

## Discovery (windows/discovery.js, shared/protocol.js)
- One UDP socket bound to 47801 with `reuseAddr` and broadcast on. JSON datagrams, no encryption or signature.
- Types: `beacon` `{t,v,id,name,port,fp,os,role:'host'[,rc]}`, `probe` `{t,v,id}` (answer: unicast beacon to the sender), `invite` `{t,v,id,name,os,port,fp}` (a Mac asks a PC to pair). `v` must equal `PROTOCOL_VERSION` (1), else ignored; own `id` ignored.
- Cadence: a beacon every `BEACON_MS` = 2000 ms to each interface broadcast address, each default gateway, and 255.255.255.255; periodic probes (`PROBE_MS`); a unicast probe with no reply within 1500 ms means nobody there; peers expire after `DEVICE_STALE_MS`.
- Each beacon carries the sender's cert fingerprint `fp`, so a peer's identity is announced in cleartext and checked later against the TLS certificate (inferred from pinning in the protocol doc; verify in Phase 6).
- No mDNS/SSDP/cloud rendezvous found in source (the only `dgram` use in `discovery.js` is this socket).

## External hosts
- Windows DNS cache: empty (no names resolved in the cache at this moment).
- Hostnames in source: `api.github.com` (update check, `shared/updates.js`), `dl.google.com` (ADB download), `github.com` (ViGEmBus and Virtual Display Driver downloads), all user-triggered or periodic updates. Nothing else; no analytics or relay server. (Static search only; confirm with a DNS capture in Phase 3.)

## Open
- What listens on TCP 58086 (Node utility, probably the fx2 file server or the web client). Read `shared/fx2.js` and `shared/web/*`.
- Ubuntu side not run yet; `scripts/ubuntu-phase1.sh` must run on 192.168.50.19 (its DNS sample and `ss` output are needed).

## Commands for Phase 3 (do not start until you say go)
Ubuntu (192.168.50.19):
```
sudo tcpdump -i any -s0 -w ~/td-ubuntu.pcap 'host 192.168.50.16 or udp port 47801'
```
Windows (admin PowerShell):
```
pktmon filter add -i 192.168.50.19
pktmon start --capture --pkt-size 0 -f C:\Users\Soul\lo\twindesk-re\captures\td-win.etl
pktmon stop
pktmon etl2pcap C:\Users\Soul\lo\twindesk-re\captures\td-win.etl -o C:\Users\Soul\lo\twindesk-re\captures\td-win.pcapng
```
