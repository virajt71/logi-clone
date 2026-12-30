# Flow protocol v1 (our own design)

Shape follows the publicly documented TwinDesk architecture (UDP discovery on 47801, one mutual-TLS WebSocket per
link on TCP 47800, JSON control messages, 1 s ping / 8 s timeout). **Not wire-compatible** with TwinDesk: its
discovery, pairing and hello/welcome schemas are only in its GPL source, which this project deliberately does not read.

## Identity
Each computer has a random `id` (uuid) and a self-signed certificate. Its fingerprint `fp` is the SHA-256 (hex) of the DER cert.

## Discovery (UDP, default port 47801)
Beacon every 1 s, JSON: `{ "t":"beacon", "v":1, "id", "name", "port", "fp" }`. Own beacons (same id) are ignored.
Beacons are unauthenticated hints; trust comes only from the pinned fingerprint or the pairing check below.

## Session (WSS, default port 47800)
Both sides present certificates (mutual TLS, self-signed accepted at TLS level, identity checked by fingerprint).
1. Guest -> `{t:"hello", v:2, id, name, ...}`; host -> `{t:"welcome", v:2, id, name, nonce}` (nonce = 16 random bytes, hex).
   A guest that has the host pinned sends `known: true` and its `nonce`. Otherwise it sends `commit`, the SHA-256 (hex)
   of its nonce, and not the nonce.
2. **Known peer** (id pinned with the same fp): both send `{t:"ready"}` and the link is connected. A pinned id whose fp differs closes the link (code 4003, certificate mismatch).
3. **New peer**: only while the host is searching for computers (within 5 minutes of Add computer), else 4009. After
   `welcome` the guest sends `{t:"reveal", nonce}`; the host closes (4002) unless it matches `commit`. Both then compute
   the same 6-digit SAS and show it; each user confirms it matches. Each sends `{t:"pair.decision", ok}`. Both ok ->
   both pin `{id, name, fp}` and send `ready`. Any decline, or 60 s without an answer, closes the link (4004).
   `SAS = (first 4 bytes of SHA-256(sort([fpGuest, fpHost]).join("") + nonceGuest + nonceHost)) mod 10^6`, zero-padded.
   It binds both certificates and nonces neither side could choose after seeing the other's: the host picks its nonce
   having seen only a promise of the guest's. So a man in the middle cannot search for nonces that make two codes agree.
   A version that sends a new peer's `nonce` outright is refused (4008): it has to be updated.

The host holds at most 8 incoming connections, 2 from one address, and closes one that has not said who it is in 10 s.
4. Keepalive: `{t:"ping"}` every 1 s, close after 8 s without any message. Unknown fields and unknown `t` are ignored.

A host that does not know a guest saying `known: true` closes
with 4006 instead of asking to pair.

## Reconnecting
A computer with pinned peers listens and sends beacons from start-up. Of two paired computers, the one with the smaller
`id` dials when it hears the other's beacon.

## Mice
After `ready`, and when it changes: `{t:"mice", mice:[{id, host}]}`, where `id` is a mouse's unit id and `host` the
Easy-Switch host (from 0) that the sender is for it. Sending the mouse is local: the computer that has it asks it to
switch to the host the other one reported.

## Devices
`caps` includes `"here"`. After `ready`, and when it changes: `{t:"here", devices:[{id, kind}]}`, the devices online on
the sender. The receiver shows one that is not online on its own side as being on the sender, and stops doing so when
the sender no longer lists it or disconnects. Without `"here"`, a device sent there is shown there until it is seen
again.

## Screens
After `ready`, and when they change: `{t:"screens", screens:[{x, y, width, height, label}]}`, the sender's monitors in
its own coordinates. `{t:"layout", x, y, at}` says where the receiver's desktop origin is in the sender's coordinates,
placed at time `at` (ms); the receiver keeps the negation if `at` is newer than what it has.

## Crossing an edge
The computer with the mouse sends `{t:"enter", id, x, y}`: put your pointer here, in your coordinates. The receiver
answers `{t:"entered", id, error}` with `error` null once it has. Only then does the sender switch the mouse to the
receiver's host. No answer, or an error, means nothing is switched.

## Keyboard
`hello` and `welcome` carry `caps`; `"keyboard"` says the sender does what follows. Without it the keyboard is not sent.
If the peer has not reported a channel for the keyboard, the one the keyboard itself names after that computer is used.
The `mice` list carries every device's channel, keyboards included. The computer that has the devices switches the
keyboard, then the mouse, and sends `{t:"moved", units:[id]}` for those that left. The receiver looks for them and
answers `{t:"arrived", units}` with those it has, within 6 s. If the keyboard left and the mouse did not, the sender
also sends `{t:"return", units}`; the receiver switches those back to the sender's channel, and only for devices just
announced by `moved`.

Later feature messages (input crossing, clipboard, files) are added as new `t` values after `ready`.

## Sharing what is copied
`caps` includes `"share"`. Once connected, the host sends `{t:"share-ready"}` and the guest opens a second WebSocket to
the same port at path `/share`, checking the certificate. It is accepted only from a paired, connected computer. Both
sides use it in both directions.

Control messages are JSON text, with `n` numbering the sender's transfers:

- `{t:"offer", n, kind, total, count}`, `kind` one of `text` (UTF-8), `image` (PNG), `files`.
- `{t:"entries", n, entries:[{path, size, dir}]}`, in batches. Paths are relative, with `/`, a folder before its content.
- Binary messages: 4 bytes of `n` (big-endian), then a piece of the current file, in the order listed.
- `{t:"end", n, i, sha256}` after each file, `{t:"done", n}` after the last.
- `{t:"refuse", n, reason}` from the receiver; `{t:"cancel", n, incoming}` from either side.

The receiver refuses names that could leave its folder or that some system cannot write, checks free space, and removes
partial data.

