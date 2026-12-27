import crypto from 'node:crypto';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import type { TLSSocket } from 'node:tls';
import WebSocket, { WebSocketServer } from 'ws';
import {
  DEFAULT_SEARCH_TIMEOUT_MS,
  EMPTY_SNAPSHOT,
  type FlowEngine,
  type FlowListener,
  type FlowPeer,
  type FlowSnapshot
} from '../../shared/flow/types';
import { Discovery, type Sighting } from './discovery';
import { computeSas, createIdentity, fingerprintOfDer, type Identity } from './identity';
import type { FlowStore, PinnedPeer } from './store';

export interface NetworkEngineOptions {
  name: string;
  store: FlowStore;
  /** TLS/WebSocket port. 0 picks a free one (tests). Default 47800. */
  port?: number;
  discoveryPort?: number;
  discoveryTarget?: string;
  /** Set false to skip UDP (tests connect with connectTo). */
  enableDiscovery?: boolean;
  searchTimeoutMs?: number;
  pingMs?: number;
  timeoutMs?: number;
  connectTimeoutMs?: number;
  pairingTimeoutMs?: number;
}

type Reason = 'certificate-mismatch' | 'pairing-declined' | 'pairing-timeout' | 'pairing-mismatch' | 'timeout' | 'busy' | 'protocol';

const REASON_TEXT: Record<Reason, string> = {
  'certificate-mismatch': 'This computer\'s certificate changed. Forget it and pair again only if you trust the new device.',
  'pairing-declined': 'Pairing was declined.',
  'pairing-timeout': 'Pairing timed out.',
  'pairing-mismatch': 'The other computer does not recognise this pairing. Forget this computer on both sides and try again.',
  timeout: 'The connection to the other computer timed out.',
  busy: 'Another pairing is already in progress.',
  protocol: 'The other computer sent something unexpected.'
};
const CLOSE_CODE: Record<Reason, number> = {
  'certificate-mismatch': 4003, 'pairing-declined': 4004, 'pairing-timeout': 4004, 'pairing-mismatch': 4006,
  timeout: 4005, busy: 4007, protocol: 4002
};

interface Link {
  ws: WebSocket;
  role: 'guest' | 'host';
  peerFp: string;
  nonce: string;
  peerId?: string;
  peerName?: string;
  peerNonce?: string;
  mode?: 'known' | 'pair';
  peerReady?: boolean;
  myDecision?: boolean;
  theirDecision?: boolean;
  sas?: string;
  connected?: boolean;
  lastRx: number;
  timers: ReturnType<typeof setInterval>[];
  killTimer?: ReturnType<typeof setTimeout>;
  closeReason?: Reason;
  settle?: { resolve: () => void; reject: (e: Error) => void };
}

const HEX32 = /^[0-9a-f]{32}$/;
const MAX_SIGHTINGS = 256;
const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;

export class NetworkFlowEngine implements FlowEngine {
  static async create(opts: NetworkEngineOptions): Promise<NetworkFlowEngine> {
    let identity = opts.store.loadIdentity();
    if (!identity) {
      identity = await createIdentity(opts.name);
      opts.store.saveIdentity(identity);
    }
    return new NetworkFlowEngine({ ...opts }, identity);
  }

  private snapshot: FlowSnapshot = EMPTY_SNAPSHOT;
  private listeners = new Set<FlowListener>();
  private pinned = new Map<string, PinnedPeer>();
  private sightings = new Map<string, Sighting & { seenAt: number }>();
  private links = new Set<Link>();
  private pairingLink: Link | null = null;
  private pairingTimer: ReturnType<typeof setTimeout> | null = null;
  private server: https.Server | null = null;
  private wss: WebSocketServer | null = null;
  private discovery: Discovery | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private pruneTimer: ReturnType<typeof setInterval> | null = null;
  private discovering = false;
  private searchExpired = false;
  private error: string | null = null;

  private constructor(private readonly opts: NetworkEngineOptions, readonly identity: Identity) {
    for (const p of opts.store.loadPinned()) this.pinned.set(p.id, p);
    this.publish();
  }

  /** The port the session server listens on (after startDiscovery or listen). */
  get port(): number {
    return (this.server?.address() as AddressInfo | null)?.port ?? 0;
  }

  getSnapshot(): FlowSnapshot { return this.snapshot; }

  subscribe(listener: FlowListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // ---- FlowEngine ----

  startDiscovery(): void {
    this.error = null;
    this.discovering = true;
    this.searchExpired = false;
    this.publish();
    void this.begin().catch((e: Error) => {
      this.discovering = false;
      this.error = `Could not start searching: ${e.message}`;
      this.publish();
    });
  }

  cancelDiscovery(): void {
    this.discovering = false;
    this.error = null;
    this.stopDiscovery();
    this.sightings.clear();
    this.publish();
  }

  async connect(peerId: string): Promise<void> {
    const s = this.sightings.get(peerId);
    if (!s) throw new Error('That computer is not visible on the network right now.');
    await this.connectTo(s.address, s.port, peerId);
  }

  /** Open a session to host:port directly (also used by tests, bypassing discovery). */
  async connectTo(host: string, port: number, expectedPeerId?: string): Promise<void> {
    if (expectedPeerId && [...this.links].some((l) => l.peerId === expectedPeerId)) {
      throw new Error('Already connected to that computer.');
    }
    if (this.pairingLink) throw new Error(REASON_TEXT.busy);
    await this.startServer();
    this.error = null;
    const expected = expectedPeerId ? this.pinned.get(expectedPeerId) : undefined;
    const ws = new WebSocket(`wss://${host}:${port}`, {
      cert: this.identity.cert,
      key: this.identity.key,
      rejectUnauthorized: false, // identity is checked by fingerprint below, not by a CA
      minVersion: 'TLSv1.3',
      maxPayload: 64 * 1024
    });
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        ws.terminate();
        reject(new Error(REASON_TEXT.timeout));
      }, this.opts.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS);
      ws.once('open', () => { clearTimeout(timeout); resolve(); });
      ws.once('error', (err) => { clearTimeout(timeout); reject(err); });
    });
    const raw = (ws as unknown as { _socket: TLSSocket })._socket.getPeerCertificate().raw;
    const link = this.addLink(ws, 'guest', raw);
    if (!link) throw new Error('The other computer did not present a certificate.');
    if (expected && expected.fp !== link.peerFp) {
      this.closeLink(link, 'certificate-mismatch');
      throw new Error(REASON_TEXT['certificate-mismatch']);
    }
    const done = new Promise<void>((resolve, reject) => { link.settle = { resolve, reject }; });
    this.send(link, { t: 'hello', v: 1, id: this.identity.id, name: this.identity.name, nonce: link.nonce });
    return done;
  }

  confirmPairing(accept: boolean): void {
    const link = this.pairingLink;
    if (!link || link.myDecision !== undefined) return;
    link.myDecision = accept;
    this.send(link, { t: 'pair.decision', ok: accept });
    this.clearPairingPrompt(link);
    this.evaluate(link);
  }

  forget(peerId: string): void {
    this.pinned.delete(peerId);
    this.opts.store.savePinned([...this.pinned.values()]);
    for (const l of [...this.links]) if (l.peerId === peerId) l.ws.close(1000);
    this.publish();
  }

  dispose(): void {
    this.stopDiscovery();
    if (this.pairingTimer) clearTimeout(this.pairingTimer);
    this.pairingTimer = null;
    this.pairingLink = null;
    for (const l of [...this.links]) {
      if (l.killTimer) clearTimeout(l.killTimer);
      l.ws.terminate();
    }
    this.wss?.close();
    this.server?.close();
    this.server = null;
    this.wss = null;
    this.listenPromise = null;
    this.listeners.clear();
  }

  // ---- server and discovery ----

  private listenPromise: Promise<void> | null = null;

  /** Start the session server (idempotent) and return its port. */
  async listen(): Promise<number> {
    await this.startServer();
    return this.port;
  }

  private startServer(): Promise<void> {
    if (this.listenPromise) return this.listenPromise;
    this.listenPromise = new Promise((resolve, reject) => {
      const server = https.createServer({
        cert: this.identity.cert,
        key: this.identity.key,
        requestCert: true,
        rejectUnauthorized: false,
        minVersion: 'TLSv1.3'
      });
      const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });
      wss.on('connection', (ws, req) => {
        const raw = (req.socket as TLSSocket).getPeerCertificate().raw;
        if (!this.addLink(ws, 'host', raw)) ws.close(4001);
      });
      server.once('error', (e) => { this.listenPromise = null; reject(e); });
      server.listen(this.opts.port ?? 47800, () => {
        this.server = server;
        this.wss = wss;
        resolve();
      });
    });
    return this.listenPromise;
  }

  private async begin(): Promise<void> {
    await this.startServer();
    if (!this.discovering) return;
    if (this.opts.enableDiscovery !== false) {
      this.discovery?.stop();
      this.discovery = new Discovery(
        { id: this.identity.id, name: this.identity.name, port: this.port, fp: this.identity.fp },
        (s) => {
          if (!this.sightings.has(s.id) && this.sightings.size >= MAX_SIGHTINGS) {
            const oldest = this.sightings.keys().next().value;
            if (oldest !== undefined) this.sightings.delete(oldest);
          }
          this.sightings.set(s.id, { ...s, seenAt: Date.now() });
          this.publish();
        },
        { port: this.opts.discoveryPort, target: this.opts.discoveryTarget }
      );
      await this.discovery.start();
    }
    this.searchTimer = setTimeout(() => {
      this.searchExpired = true;
      this.publish();
    }, this.opts.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS);
    this.pruneTimer = setInterval(() => {
      const cutoff = Date.now() - 5000;
      let changed = false;
      for (const [id, s] of this.sightings) if (s.seenAt < cutoff) { this.sightings.delete(id); changed = true; }
      if (changed) this.publish();
    }, 1000);
  }

  private stopDiscovery(): void {
    this.discovery?.stop();
    this.discovery = null;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.searchTimer = this.pruneTimer = null;
  }

  // ---- links ----

  private addLink(ws: WebSocket, role: 'guest' | 'host', raw: Buffer | undefined): Link | null {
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

  private onMessage(link: Link, msg: Record<string, unknown>): void {
    switch (msg.t) {
      case 'hello':
        if (link.role === 'host' && !link.peerId) this.onHandshake(link, msg, true);
        break;
      case 'welcome':
        if (link.role === 'guest' && !link.peerId) this.onHandshake(link, msg, false);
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
      default: // ping and unknown message types are ignored (forward compatibility)
    }
  }

  private onHandshake(link: Link, msg: Record<string, unknown>, replyWelcome: boolean): void {
    if (typeof msg.id !== 'string' || typeof msg.name !== 'string' || typeof msg.nonce !== 'string' || !HEX32.test(msg.nonce)) {
      return this.closeLink(link, 'protocol');
    }
    link.peerId = msg.id;
    link.peerName = msg.name.slice(0, 64);
    link.peerNonce = msg.nonce;
    if ([...this.links].some((l) => l !== link && l.peerId === link.peerId)) return this.closeLink(link, 'busy');
    if (replyWelcome) this.send(link, { t: 'welcome', v: 1, id: this.identity.id, name: this.identity.name, nonce: link.nonce });

    const pin = this.pinned.get(link.peerId);
    if (pin) {
      if (pin.fp !== link.peerFp) return this.closeLink(link, 'certificate-mismatch');
      link.mode = 'known';
      this.send(link, { t: 'ready' });
      return this.evaluate(link);
    }
    if (this.pairingLink) return this.closeLink(link, 'busy');
    link.mode = 'pair';
    const guestNonce = link.role === 'guest' ? link.nonce : link.peerNonce!;
    const hostNonce = link.role === 'host' ? link.nonce : link.peerNonce!;
    link.sas = computeSas(this.identity.fp, link.peerFp, guestNonce, hostNonce);
    this.pairingLink = link;
    this.pairingTimer = setTimeout(() => this.closeLink(link, 'pairing-timeout'), this.opts.pairingTimeoutMs ?? 60_000);
    this.publish();
  }

  private evaluate(link: Link): void {
    if (link.connected || !link.peerId) return;
    if (link.mode === 'known' && link.peerReady) return this.markConnected(link);
    if (link.mode === 'pair') {
      if (link.myDecision === false || link.theirDecision === false) return this.closeLink(link, 'pairing-declined');
      if (link.myDecision && link.theirDecision) {
        this.pinned.set(link.peerId, { id: link.peerId, name: link.peerName ?? '', fp: link.peerFp });
        this.opts.store.savePinned([...this.pinned.values()]);
        this.send(link, { t: 'ready' });
        this.markConnected(link);
      }
    }
  }

  private markConnected(link: Link): void {
    link.connected = true;
    link.settle?.resolve();
    link.settle = undefined;
    this.publish();
  }

  private clearPairingPrompt(link: Link): void {
    if (this.pairingLink !== link) return;
    this.pairingLink = null;
    if (this.pairingTimer) clearTimeout(this.pairingTimer);
    this.pairingTimer = null;
    this.publish();
  }

  private closeLink(link: Link, reason: Reason): void {
    link.closeReason ??= reason;
    try { link.ws.close(CLOSE_CODE[reason]); } catch { /* already closed */ }
    // A peer that never answers the close handshake must not linger.
    if (!link.killTimer) link.killTimer = setTimeout(() => link.ws.terminate(), 1000).unref();
  }

  private onClosed(link: Link, code: number): void {
    if (link.killTimer) clearTimeout(link.killTimer);
    link.killTimer = undefined;
    // A close code sent by the peer tells us why it hung up.
    link.closeReason ??= (Object.keys(CLOSE_CODE) as Reason[]).find((r) => CLOSE_CODE[r] === code);
    link.timers.forEach(clearInterval);
    this.links.delete(link);
    const relevant = Boolean(link.settle || link.connected || link.mode === 'pair' || link === this.pairingLink);
    this.clearPairingPrompt(link);
    if (link.closeReason && relevant) this.error = REASON_TEXT[link.closeReason];
    link.settle?.reject(new Error(link.closeReason ? REASON_TEXT[link.closeReason] : 'The connection was closed.'));
    link.settle = undefined;
    this.publish();
  }

  private send(link: Link, msg: object): void {
    if (link.ws.readyState === WebSocket.OPEN) link.ws.send(JSON.stringify(msg));
  }

  // ---- snapshot ----

  private publish(): void {
    const peers = new Map<string, FlowPeer>();
    for (const p of this.pinned.values()) peers.set(p.id, { id: p.id, name: p.name, paired: true, connected: false });
    for (const s of this.sightings.values()) {
      peers.set(s.id, { id: s.id, name: s.name, paired: this.pinned.has(s.id), connected: false });
    }
    for (const l of this.links) {
      if (l.connected && l.peerId) peers.set(l.peerId, { id: l.peerId, name: l.peerName ?? '', paired: true, connected: true });
    }
    const list = [...peers.values()];
    const anyOnline = list.some((p) => p.connected || this.sightings.has(p.id));
    const state = !this.discovering
      ? 'idle'
      : anyOnline ? 'found' : this.searchExpired ? 'not-found' : 'searching';
    const pl = this.pairingLink;
    this.snapshot = {
      state,
      peers: list,
      pairing: pl && pl.sas && pl.peerId && pl.myDecision === undefined
        ? { peerId: pl.peerId, peerName: pl.peerName ?? '', sas: pl.sas }
        : null,
      error: this.error
    };
    this.listeners.forEach((l) => l(this.snapshot));
  }
}
