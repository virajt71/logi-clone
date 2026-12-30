/** The state of the network engine, and what it tells the window. */
import https from 'node:https';
import { type AddressInfo } from 'node:net';
import WebSocket, { WebSocketServer } from 'ws';
import { EMPTY_SNAPSHOT, type FlowListener, type FlowDevice, type FlowMouse, type FlowPeer, type FlowSnapshot } from '../../shared/flow/types';
import { Backoff } from '../supervise';
import { type Display, type Point } from '../../shared/flow/layout';
import { Discovery, type Sighting } from './discovery';
import { type Identity } from './identity';
import { type Layout, type PinnedPeer } from './store';
import { type Monitor } from '../../shared/flow/arrange';
import { type NetworkEngineOptions, type Link, CAPS } from './types';

export abstract class FlowBase {
  protected abstract mouseFor(link?: Link): FlowMouse | undefined;
  protected abstract keyboardHere(): FlowSnapshot['keyboard'];
  protected abstract keyboardFor(link: Link): FlowDevice | undefined;
  protected abstract keyboardChannel(link: Link, keyboard: FlowDevice): number | undefined;

  protected snapshot: FlowSnapshot = EMPTY_SNAPSHOT;

  protected listeners = new Set<FlowListener>();

  protected pinned = new Map<string, PinnedPeer>();

  protected sightings = new Map<string, Sighting & { seenAt: number }>();

  protected links = new Set<Link>();

  protected pairingLink: Link | null = null;

  protected pairingTimer: ReturnType<typeof setTimeout> | null = null;

  protected server: https.Server | null = null;

  protected wss: WebSocketServer | null = null;

  protected discovery: Discovery | null = null;

  protected searchTimer: ReturnType<typeof setTimeout> | null = null;

  protected pruneTimer: ReturnType<typeof setInterval> | null = null;

  protected discovering = false;

  protected searchingSince = 0;

  protected searchExpired = false;

  protected error: string | null = null;

  protected devices: FlowDevice[] = [];

  /** Devices that are on another computer, by unit id: as it says, or as last sent there. */
  protected away = new Map<string, { kind: FlowDevice['kind']; name: string; peer: string }>();

  protected readonly watchers = new Set<() => void>();

  protected channels: Record<string, number>;

  protected screens: Display[] = [];

  protected handoffs = 0;

  protected monitors: Monitor[] | null = null;

  protected arranging: { until: number; owners: string[]; offsets: Record<string, Point>; timer: ReturnType<typeof setTimeout> } | null = null;

  protected layouts: Record<string, Layout>;

  protected enabled: boolean;

  protected readonly dialled = new Map<string, number>();

  protected readonly unheard = new Map<string, { at: number; backoff: Backoff }>();

  protected readonly dialling = new Set<string>();

  protected dialTimer: ReturnType<typeof setInterval> | undefined;

  protected retryTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly listenBackoff: Backoff;

  protected listenFailed = false;

  protected disposed = false;

  /** Paired computers that no longer accept us; left alone until the user connects by hand. */
  protected readonly refused = new Set<string>();

  protected constructor(protected readonly opts: NetworkEngineOptions, readonly identity: Identity) {
    for (const p of opts.store.loadPinned()) this.pinned.set(p.id, p);
    this.channels = opts.store.loadChannels();
    this.layouts = opts.store.loadLayouts();
    this.enabled = opts.store.loadEnabled();
    this.listenBackoff = new Backoff(opts.retryMs ?? 1000, 30_000);
    this.publish();
  }

  protected caps(): string[] {
    return this.opts.onShareChannel ? [...CAPS, 'share'] : CAPS;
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

  protected listenPromise: Promise<void> | null = null;

  protected send(link: Link, msg: object): void {
    if (link.ws.readyState === WebSocket.OPEN) link.ws.send(JSON.stringify(msg));
  }

  protected publish(): void {
    const peers = new Map<string, FlowPeer>();
    for (const p of this.pinned.values()) peers.set(p.id, { id: p.id, name: p.name, paired: true, connected: false, host: null, screens: null, monitors: null, offset: null, keyboard: null });
    for (const s of this.sightings.values()) {
      peers.set(s.id, { id: s.id, name: s.name, paired: this.pinned.has(s.id), connected: false, host: null, screens: null, monitors: null, offset: null, keyboard: null });
    }
    for (const l of this.links) {
      if (!l.connected || !l.peerId) continue;
      const mouse = this.mouseFor(l);
      const host = (mouse && l.mice?.get(mouse.id)) ?? null;
      const keys = this.keyboardFor(l);
      const keyboard = !keys ? null : this.keyboardChannel(l, keys) === undefined ? 'stays' : 'follows';
      const monitors = l.monitors?.length ? l.monitors : null;
      peers.set(l.peerId, { id: l.peerId, name: l.peerName ?? '', paired: true, connected: true, host, screens: null, monitors, offset: null, keyboard });
    }
    const list = [...peers.values()].map((p) => {
      const layout = p.paired ? this.layouts[p.id] : undefined;
      return layout ? { ...p, screens: layout.screens.length ? layout.screens : null, offset: layout.offset } : p;
    });
    const anyOnline = list.some((p) => p.connected || this.sightings.has(p.id));
    const state = !this.discovering
      ? 'idle'
      : anyOnline ? 'found' : this.searchExpired ? 'not-found' : 'searching';
    const pl = this.pairingLink;
    this.snapshot = {
      name: this.identity.name,
      state,
      peers: list,
      mouse: this.mouseFor() ?? null,
      keyboard: this.keyboardHere(),
      away: Object.fromEntries([...this.away.values()].map((a) => [a.kind, a.name])),
      enabled: this.enabled,
      screens: this.screens,
      monitors: this.monitors,
      arranging: this.arranging && { until: this.arranging.until },
      pairing: pl && pl.sas && pl.peerId && pl.myDecision === undefined
        ? { peerId: pl.peerId, peerName: pl.peerName ?? '', sas: pl.sas }
        : null,
      error: this.error
    };
    this.listeners.forEach((l) => l(this.snapshot));
  }
}
