/** One connection to another computer: opening, messages and closing. */
import crypto from 'node:crypto';
import { isIPv4 } from 'node:net';
import { type TLSSocket } from 'node:tls';
import WebSocket from 'ws';
import { parseDisplays } from '../../shared/flow/layout';
import { fingerprintOfDer } from './identity';
import { parseMonitors } from '../../shared/flow/arrange';
import { type Reason, REASON_TEXT, CLOSE_CODE, type Link, HANDSHAKE_MS, REDIAL_MS, SHARE_PATH } from './types';
import { FlowPairing } from './pairing';

export abstract class FlowLinks extends FlowPairing {
  abstract start(): void;

  /** Note where a paired computer is, for when it is not heard. */
  protected keepAddress(link: Link): void {
    const id = link.peerId!;
    const pin = this.pinned.get(id);
    if (!pin) return;
    // One that called in does not say which port it listens on.
    const host = link.dialled?.host ?? link.address?.replace(/^::ffff:/, '');
    const port = link.dialled?.port ?? this.sightings.get(id)?.port ?? pin.port ?? 47800;
    if (!host || !isIPv4(host) || (pin.address === host && pin.port === port)) return;
    this.pinned.set(id, { ...pin, address: host, port });
    this.opts.store.savePinned([...this.pinned.values()]);
  }

  protected addLink(ws: WebSocket, role: 'guest' | 'host', raw: Buffer | undefined): Link | null {
    if (!raw || raw.length === 0) { ws.close(4001); return null; }
    const link: Link = {
      ws, role, peerFp: fingerprintOfDer(raw), nonce: crypto.randomBytes(16).toString('hex'),
      lastRx: Date.now(), timers: []
    };
    this.links.add(link);
    const pingMs = this.opts.pingMs ?? 1000;
    const timeoutMs = this.opts.timeoutMs ?? 8000;
    link.timers.push(setInterval(() => this.send(link, { t: 'ping' }), pingMs));
    link.timers.push(setInterval(() => {
      if (Date.now() - link.lastRx > timeoutMs) this.closeLink(link, 'timeout');
    }, pingMs));
    link.timers.push(setTimeout(() => {
      // One that is being paired has its own, longer limit.
      if (!link.connected && link !== this.pairingLink) this.closeLink(link, 'timeout');
    }, this.opts.handshakeTimeoutMs ?? HANDSHAKE_MS));
    ws.on('message', (data, isBinary) => {
      link.lastRx = Date.now();
      if (isBinary) return;
      let msg: Record<string, unknown>;
      try { msg = JSON.parse(data.toString()); } catch { return this.closeLink(link, 'protocol'); }
      if (typeof msg?.t === 'string') this.onMessage(link, msg);
    });
    ws.on('close', (code) => this.onClosed(link, code));
    ws.on('error', () => {});
    return link;
  }

  protected onMessage(link: Link, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'hello':
        if (link.role === 'host' && !link.peerId) this.onHandshake(link, msg, true);
        break;
      case 'welcome':
        if (link.role === 'guest' && !link.peerId) this.onHandshake(link, msg, false);
        break;
      case 'share-ready':
        if (link.connected && link.role === 'guest') this.dialShare(link);
        break;
      case 'reveal':
        this.onReveal(link, msg.nonce);
        break;
      case 'ready':
        link.peerReady = true;
        this.evaluate(link);
        break;
      case 'pair.decision':
        if (link.mode !== 'pair') return this.closeLink(link, 'pairing-mismatch');
        link.theirDecision = msg.ok === true;
        this.evaluate(link);
        break;
      case 'moved':
      case 'return':
      case 'arrived': {
        if (!link.connected || !Array.isArray(msg.units)) break;
        const units = msg.units.slice(0, 4).filter((u): u is string => typeof u === 'string' && u.length <= 64);
        if (msg.t === 'moved') void this.onMoved(link, units);
        else if (msg.t === 'return') void this.onReturn(link, units);
        else this.arrived(link, units);
        break;
      }
      case 'here':
        if (link.connected && link.caps?.includes('here') && Array.isArray(msg.devices)) {
          this.onHere(link, new Map(msg.devices.slice(0, 8).flatMap((d: { id?: unknown; kind?: unknown }) =>
            typeof d?.id === 'string' && d.id.length <= 64 && (d.kind === 'mouse' || d.kind === 'keyboard')
              ? [[d.id, d.kind] as const] : [])));
        }
        break;
      case 'mice':
        if (link.connected && Array.isArray(msg.mice)) {
          link.mice = new Map(msg.mice.slice(0, 8).flatMap((m: { id?: unknown; host?: unknown }) =>
            typeof m?.id === 'string' && m.id.length <= 64 && Number.isInteger(m.host) && (m.host as number) >= 0 && (m.host as number) < 16
              ? [[m.id, m.host as number] as const] : []));
          const keys = this.keyboardFor(link);
          if (keys) {
            const channel = this.keyboardChannel(link, keys);
            console.info(`[flow] ${link.peerName}: ${!link.caps?.includes('keyboard') ? 'runs a version without keyboard follow'
              : channel === undefined ? 'keyboard channel unknown' : `keyboard follows to channel ${channel + 1}`}`);
          }
          this.publish();
        }
        break;
      case 'monitors':
        if (link.connected) {
          link.monitors = parseMonitors(msg.monitors);
          this.publish();
        }
        break;
      case 'arrange':
        if (link.connected) void this.onArrange(link, msg.changes);
        break;
      case 'arranged':
        link.arranged?.(typeof msg.error === 'string' ? msg.error.slice(0, 200) : null);
        break;
      case 'keep':
      case 'revert':
        // Only the computer that asked may settle it.
        if (!link.arrangedHere) break;
        link.arrangedHere = false;
        if (msg.t === 'keep') this.opts.arranger?.keep();
        else void this.opts.arranger?.revert().then(() => this.readMonitors());
        break;
      case 'screens':
        if (link.connected) this.keepLayout(link.peerId!, { screens: parseDisplays(msg.screens) });
        break;
      case 'layout': {
        const { x, y, at } = msg as { x?: unknown; y?: unknown; at?: unknown };
        if (!link.connected || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(at)) break;
        if ((at as number) > (this.layouts[link.peerId!]?.at ?? 0)) {
          this.keepLayout(link.peerId!, { offset: { x: -(x as number), y: -(y as number) }, at: at as number });
        }
        break;
      }
      case 'enter': {
        const { id, x, y } = msg as { id?: unknown; x?: unknown; y?: unknown };
        if (!link.connected || !Number.isInteger(id) || !Number.isFinite(x) || !Number.isFinite(y)) break;
        void this.onEnter(link, id as number, { x: x as number, y: y as number });
        break;
      }
      case 'entered':
        if (link.entering && link.entering.id === msg.id) {
          link.entering.done(typeof msg.error === 'string' ? msg.error.slice(0, 200) : null);
        }
        break;
      default: // ping and unknown message types are ignored (forward compatibility)
    }
  }

  protected markConnected(link: Link): void {
    link.connected = true;
    this.unheard.delete(link.peerId!);
    link.settle?.resolve();
    link.settle = undefined;
    this.error = null;
    this.keepAddress(link);
    this.sendMice(link);
    this.sendHere(link);
    this.send(link, { t: 'screens', screens: this.screens });
    this.sendMonitors(link);
    this.sendLayout(link);
    // The one that dialled opens the second connection, once the other says it is ready for it.
    if (link.role === 'host' && link.caps?.includes('share') && this.opts.onShareChannel) this.send(link, { t: 'share-ready' });
    // A computer paired just now is to be found again after a restart or a dropped link.
    this.start();
    this.publish();
  }

  protected dialShare(link: Link): void {
    if (!this.opts.onShareChannel || !link.target || link.share || !this.links.has(link)) return;
    const ws = new WebSocket(`wss://${link.target}${SHARE_PATH}`, {
      cert: this.identity.cert, key: this.identity.key, rejectUnauthorized: false, minVersion: 'TLSv1.3', maxPayload: 64 * 1024
    });
    link.share = ws;
    ws.on('error', () => {});
    ws.on('close', () => {
      if (link.share !== ws) return;
      link.share = undefined;
      // Dropped on its own: open it again while the computers are still connected.
      if (link.connected && this.links.has(link)) setTimeout(() => this.dialShare(link), REDIAL_MS).unref();
    });
    ws.once('open', () => {
      const raw = (ws as unknown as { _socket: TLSSocket })._socket.getPeerCertificate().raw;
      if (!raw || fingerprintOfDer(raw) !== link.peerFp) return ws.terminate();
      this.opts.onShareChannel!({ id: link.peerId!, name: link.peerName ?? '' }, ws);
    });
  }

  /** Only a computer that is paired and connected gets a second connection. */
  protected acceptShare(ws: WebSocket, raw: Buffer | undefined): void {
    const fp = raw?.length ? fingerprintOfDer(raw) : null;
    const link = [...this.links].find((l) => l.connected && l.peerFp === fp && l.peerId && this.pinned.get(l.peerId)?.fp === fp);
    if (!link || !this.opts.onShareChannel) return ws.terminate();
    link.share?.terminate();
    link.share = ws;
    ws.on('error', () => {});
    ws.on('close', () => { if (link.share === ws) link.share = undefined; });
    this.opts.onShareChannel({ id: link.peerId!, name: link.peerName ?? '' }, ws);
  }

  protected closeLink(link: Link, reason: Reason): void {
    link.closeReason ??= reason;
    try { link.ws.close(CLOSE_CODE[reason]); } catch { /* already closed */ }
    // A peer that never answers the close handshake must not linger.
    if (!link.killTimer) link.killTimer = setTimeout(() => link.ws.terminate(), 1000).unref();
  }

  protected onClosed(link: Link, code: number): void {
    if (link.killTimer) clearTimeout(link.killTimer);
    link.killTimer = undefined;
    // A close code sent by the peer tells us why it hung up.
    link.closeReason ??= (Object.keys(CLOSE_CODE) as Reason[]).find((r) => CLOSE_CODE[r] === code);
    // An older version cannot read a promise of a nonce, and calls it unexpected.
    if (link.committed && !link.peerId && link.closeReason === 'protocol') link.closeReason = 'outdated';
    link.timers.forEach(clearInterval);
    link.share?.terminate();
    link.arranged?.('The other computer disconnected.');
    // It can no longer keep or undo; what it changed here goes back when the time is up.
    if (link.peerId && this.arranging?.owners.includes(link.peerId)) this.revertArrangement();
    this.links.delete(link);
    // What a computer that says what it has no longer says cannot be known. An older one is taken at our word.
    if (link.connected && link.caps?.includes('here')) {
      for (const [id, a] of this.away) if (a.peer === link.peerId) this.away.delete(id);
    }
    const relevant = Boolean(link.settle || link.connected || link.mode === 'pair' || link === this.pairingLink);
    this.clearPairingPrompt(link);
    // Only for a computer we dialled: a stranger calling in must not stop us from reaching the real one.
    if (link.role === 'guest' && link.peerId && (link.closeReason === 'pairing-mismatch' || link.closeReason === 'certificate-mismatch')) {
      this.refused.add(link.peerId);
    }
    if (link.closeReason && relevant) this.error = REASON_TEXT[link.closeReason];
    link.entering?.done('The connection was closed.');
    clearTimeout(link.awaiting?.late);
    link.settle?.reject(new Error(link.closeReason ? REASON_TEXT[link.closeReason] : 'The connection was closed.'));
    link.settle = undefined;
    this.publish();
  }
}
