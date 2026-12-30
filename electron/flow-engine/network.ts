import https from 'node:https';
import { type TLSSocket } from 'node:tls';
import WebSocket, { WebSocketServer } from 'ws';
import { DEFAULT_SEARCH_TIMEOUT_MS, type FlowEngine } from '../../shared/flow/types';
import { Backoff } from '../supervise';
import { Discovery, type Sighting } from './discovery';
import { commitmentTo, createIdentity } from './identity';
import { type NetworkEngineOptions, REASON_TEXT, UNREACHABLE, MAX_INCOMING, MAX_FROM_ONE, MAX_SIGHTINGS, DEFAULT_CONNECT_TIMEOUT_MS, REDIAL_MS, SHARE_PATH } from './types';
import { FlowLinks } from './links';
export type { NetworkEngineOptions } from './types';

export class NetworkFlowEngine extends FlowLinks implements FlowEngine {
  static async create(opts: NetworkEngineOptions): Promise<NetworkFlowEngine> {
    let identity = opts.store.loadIdentity();
    if (!identity) {
      identity = await createIdentity(opts.name);
      // The computers paired before know the old one, so nothing is switched on until the person does it.
      if (opts.store.damaged?.('identity.json')) opts.store.saveEnabled(false);
      opts.store.saveIdentity(identity);
    }
    return new NetworkFlowEngine({ ...opts }, identity);
  }

  startDiscovery(): void {
    this.error = null;
    this.discovering = true;
    this.searchingSince = Date.now();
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
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = null;
    // Paired computers are still watched for.
    if (!this.pinned.size) {
      this.stopDiscovery();
      this.sightings.clear();
    }
    this.publish();
  }

  start(): void {
    if (!this.pinned.size || this.disposed) return;
    clearTimeout(this.retryTimer);
    void this.watch().then(() => {
      if (!this.listenFailed) return;
      this.listenFailed = false;
      this.listenBackoff.reset();
      this.error = null;
      this.opts.onProblem?.(null);
      this.publish();
    }).catch((e: Error) => {
      if (this.disposed) return;
      this.listenFailed = true;
      this.error = `Could not listen for paired computers: ${e.message}`;
      this.opts.onProblem?.(`Flow cannot listen on port ${this.opts.port ?? 47800} or ${this.opts.discoveryPort ?? 47801}. Another program may be using it.`);
      this.publish();
      clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => this.start(), this.listenBackoff.next(0));
      this.retryTimer.unref?.();
    });
  }

  /** After sleep: what was waiting to be tried again is tried now. */
  resume(): void {
    this.unheard.clear();
    this.dialled.clear();
    // The socket may not have lived through the sleep.
    this.dropSocket();
    if (this.discovering) void this.watch().catch(() => this.start());
    else this.start();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.error = null;
    this.opts.store.saveEnabled(on);
    this.publish();
  }

  async connect(peerId: string): Promise<void> {
    const seen = this.sightings.get(peerId);
    this.refused.delete(peerId);
    if (seen) return this.connectTo(seen.address, seen.port, peerId);
    // Announcements can be lost on the way while the computer itself is still reachable.
    const pin = this.pinned.get(peerId);
    if (!pin?.address || !pin.port) throw new Error(UNREACHABLE);
    try {
      await this.connectTo(pin.address, pin.port, peerId);
    } catch (e) {
      const failure = e as Error & { code?: string };
      throw failure.code || failure.message === REASON_TEXT.timeout ? new Error(UNREACHABLE) : failure;
    }
  }

  /** Open a session to host:port directly (also used by tests, bypassing discovery). */
  async connectTo(host: string, port: number, expectedPeerId?: string, quiet = false): Promise<void> {
    if (expectedPeerId && [...this.links].some((l) => l.peerId === expectedPeerId)) {
      throw new Error('Already connected to that computer.');
    }
    if (this.pairingLink) throw new Error(REASON_TEXT.busy);
    await this.startServer();
    if (!quiet) this.error = null;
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
    link.target = `${host}:${port}`;
    link.dialled = { host, port };
    if (expected && expected.fp !== link.peerFp) {
      this.closeLink(link, 'certificate-mismatch');
      throw new Error(REASON_TEXT['certificate-mismatch']);
    }
    const done = new Promise<void>((resolve, reject) => { link.settle = { resolve, reject }; });
    // A paired computer is known by its certificate. A new one gets only a promise of the nonce, so that
    // neither side, nor one in between, can choose a nonce to make the codes come out as it likes.
    link.committed = !expected;
    const nonce = expected ? { nonce: link.nonce } : { commit: commitmentTo(link.nonce) };
    this.send(link, { t: 'hello', v: 2, id: this.identity.id, name: this.identity.name, ...nonce, known: Boolean(expected), caps: this.caps() });
    return done;
  }

  forget(peerId: string): void {
    this.pinned.delete(peerId);
    delete this.layouts[peerId];
    this.opts.store.saveLayouts(this.layouts);
    this.opts.store.savePinned([...this.pinned.values()]);
    for (const l of [...this.links]) if (l.peerId === peerId) l.ws.close(1000);
    this.publish();
  }

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.dialTimer);
    this.dialTimer = undefined;
    // Quitting with a change unconfirmed puts the monitors back.
    if (this.arranging) clearTimeout(this.arranging.timer);
    void this.opts.arranger?.revert();
    this.stopDiscovery();
    if (this.pairingTimer) clearTimeout(this.pairingTimer);
    this.pairingTimer = null;
    this.pairingLink = null;
    for (const l of [...this.links]) {
      if (l.killTimer) clearTimeout(l.killTimer);
      l.share?.terminate();
      l.ws.terminate();
    }
    this.wss?.close();
    this.server?.close();
    this.server = null;
    this.wss = null;
    this.listenPromise = null;
    this.listeners.clear();
  }

  /** Start the session server (idempotent) and return its port. */
  async listen(): Promise<number> {
    await this.startServer();
    return this.port;
  }

  protected startServer(): Promise<void> {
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
      // It passes on the server's errors, which are dealt with below; unheard, they would be thrown.
      wss.on('error', () => {});
      wss.on('connection', (ws, req) => {
        const raw = (req.socket as TLSSocket).getPeerCertificate().raw;
        if (req.url === SHARE_PATH) return this.acceptShare(ws, raw);
        const address = req.socket.remoteAddress;
        const incoming = [...this.links].filter((l) => l.role === 'host');
        if (incoming.length >= MAX_INCOMING || incoming.filter((l) => l.address === address).length >= MAX_FROM_ONE) return ws.terminate();
        const link = this.addLink(ws, 'host', raw);
        if (!link) return ws.close(4001);
        link.address = address;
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

  protected async begin(): Promise<void> {
    await this.watch();
    if (!this.discovering) return;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.searchExpired = true;
      this.publish();
    }, this.opts.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS);
  }

  /** Listen, announce ourselves and note who else is there. Safe to call again. */
  protected async watch(): Promise<void> {
    await this.startServer();
    const every = Math.min(this.opts.redialMs ?? REDIAL_MS, 1000);
    this.dialTimer ??= setInterval(() => this.dialUnheard(), every);
    this.dialTimer.unref?.();
    if (this.opts.enableDiscovery === false || this.discovery) return;
    const discovery = new Discovery(
      { id: this.identity.id, name: this.identity.name, port: this.port, fp: this.identity.fp },
      (s) => {
        const seen = this.sightings.has(s.id);
        if (!seen && this.sightings.size >= MAX_SIGHTINGS) {
          const oldest = this.sightings.keys().next().value;
          if (oldest !== undefined) this.sightings.delete(oldest);
        }
        this.sightings.set(s.id, { ...s, seenAt: Date.now() });
        if (!seen) this.publish();
        this.redial(s);
      },
      {
        port: this.opts.discoveryPort, target: this.opts.discoveryTarget,
        onError: (e) => {
          console.warn(`[flow] discovery failed: ${e.message}`);
          if (this.discovery === discovery) this.dropSocket();
          this.retryTimer = setTimeout(() => this.start(), this.listenBackoff.next(0));
        }
      }
    );
    this.discovery = discovery;
    this.pruneTimer = setInterval(() => {
      const cutoff = Date.now() - 5000;
      let changed = false;
      for (const [id, s] of this.sightings) if (s.seenAt < cutoff) { this.sightings.delete(id); changed = true; }
      if (changed) this.publish();
    }, 1000);
    try {
      await discovery.start();
    } catch (e) {
      this.stopDiscovery();
      throw e;
    }
  }

  /** Reconnect to a paired computer that has appeared. One side dials, so that the two do not collide. */
  protected redial(s: Sighting): void {
    if (this.pinned.get(s.id)?.fp !== s.fp || this.identity.id > s.id) return;
    if (this.pairingLink || this.refused.has(s.id) || [...this.links].some((l) => l.peerId === s.id)) return;
    if (Date.now() - (this.dialled.get(s.id) ?? 0) < REDIAL_MS) return;
    this.dialled.set(s.id, Date.now());
    void this.connectTo(s.address, s.port, s.id, true).catch(() => {
      // Seen again in a moment, and tried again then.
    });
  }

  /** Announcements can be lost, so a paired computer that is not heard is also tried where it was last. */
  protected dialUnheard(): void {
    const now = Date.now();
    for (const pin of this.pinned.values()) {
      const linked = [...this.links].some((l) => l.peerId === pin.id);
      // One side dials, so that the two do not collide.
      if (linked || !pin.address || !pin.port || this.identity.id > pin.id) continue;
      if (this.sightings.has(pin.id) || this.refused.has(pin.id) || this.pairingLink || this.dialling.has(pin.id)) continue;
      let next = this.unheard.get(pin.id);
      if (!next) {
        const backoff = new Backoff(this.opts.redialMs ?? REDIAL_MS, 60_000);
        this.unheard.set(pin.id, (next = { at: now + backoff.next(0), backoff }));
      }
      if (now < next.at) continue;
      next.at = now + next.backoff.next(0);
      this.dialling.add(pin.id);
      void this.connectTo(pin.address, pin.port, pin.id, true).catch(() => {}).finally(() => this.dialling.delete(pin.id));
    }
  }

  /** Closes the announcements, keeping everything else about a search. */
  protected dropSocket(): void {
    this.discovery?.stop();
    this.discovery = null;
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.pruneTimer = null;
  }

  protected stopDiscovery(): void {
    if (!this.pinned.size) {
      clearInterval(this.dialTimer);
      this.dialTimer = undefined;
    }
    this.discovery?.stop();
    this.discovery = null;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    this.searchTimer = this.pruneTimer = null;
  }
}
