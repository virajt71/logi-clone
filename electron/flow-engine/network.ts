import crypto from 'node:crypto';
import https from 'node:https';
import { isIPv4 } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { TLSSocket } from 'node:tls';
import WebSocket, { WebSocketServer } from 'ws';
import {
  DEFAULT_SEARCH_TIMEOUT_MS,
  EMPTY_SNAPSHOT,
  type FlowEngine,
  type FlowListener,
  type FlowDevice,
  type FlowMouse,
  type Switched,
  type FlowPeer,
  type FlowSnapshot,
  type Arrangement
} from '../../shared/flow/types';
import { Backoff } from '../supervise';
import { parseDisplays, type Display, type Point } from '../../shared/flow/layout';
import { Discovery, type Sighting } from './discovery';
import { computeSas, commitmentTo, createIdentity, fingerprintOfDer, type Identity } from './identity';
import type { FlowStore, Layout, PinnedPeer } from './store';
import type { Arranger } from './arranger';
import { parseChanges, parseMonitors, type Monitor } from '../../shared/flow/arrange';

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
  /** Sends devices here to other hosts of theirs, in the order given, stopping at the first that fails. */
  switchHosts?: (moves: { unit: string; host: number }[]) => Promise<Switched>;
  /** Told that devices are expected to arrive, so that they are looked for. */
  onExpect?: () => void;
  /** How long devices have to show up on the computer they were sent to. */
  arrivalTimeoutMs?: number;
  /** Puts this computer's pointer somewhere; resolves to why it could not, or null. */
  placePointer?: (at: Point) => Promise<string | null>;
  /** Takes over a second connection to a paired computer, for what is copied; left out, nothing is shared. */
  onShareChannel?: (peer: { id: string; name: string }, ws: WebSocket) => void;
  /** Told when the person has moved on to another computer. */
  onCrossed?: (peerId: string) => void;
  /** Told when another computer has handed the pointer over to this one. */
  onArrival?: () => void;
  /** How long a connection has to say who it is. */
  handshakeTimeoutMs?: number;
  /** How long the other computer has to say it is ready. */
  enterTimeoutMs?: number;
  /** How long before a paired computer not heard is first dialled again, and then twice as long, up to a minute. */
  redialMs?: number;
  /** How long before a port that could not be taken is tried again, and then twice as long, up to 30 s. */
  retryMs?: number;
  /** Told why Flow cannot listen, or null once it can. */
  onProblem?: (message: string | null) => void;
  /** Moves this computer's monitors; left out where it cannot. */
  arranger?: Arranger;
  /** How long a change of monitors waits to be kept. */
  keepMs?: number;
}

type Reason = 'certificate-mismatch' | 'pairing-declined' | 'pairing-timeout' | 'pairing-mismatch' | 'timeout' | 'busy' | 'protocol' | 'outdated' | 'not-searching';

const REASON_TEXT: Record<Reason, string> = {
  'certificate-mismatch': 'This computer\'s certificate changed. Forget it and pair again only if you trust the new device.',
  'pairing-declined': 'Pairing was declined.',
  'pairing-timeout': 'Pairing timed out.',
  'pairing-mismatch': 'The other computer does not recognise this pairing. Forget this computer on both sides and try again.',
  timeout: 'The connection to the other computer timed out.',
  busy: 'Another pairing is already in progress.',
  protocol: 'The other computer sent something unexpected.',
  outdated: 'The other computer runs an older version. Update Logi Clone on both, then pair again.',
  'not-searching': 'Press Add computer on the other computer, then try again.'
};
const UNREACHABLE = 'Could not reach that computer. Check that it is awake, on this network and running Logi Clone.';
const CLOSE_CODE: Record<Reason, number> = {
  'certificate-mismatch': 4003, 'pairing-declined': 4004, 'pairing-timeout': 4004, 'pairing-mismatch': 4006,
  timeout: 4005, busy: 4007, protocol: 4002, outdated: 4008, 'not-searching': 4009
};

interface Link {
  ws: WebSocket;
  role: 'guest' | 'host';
  peerFp: string;
  nonce: string;
  peerId?: string;
  peerName?: string;
  peerNonce?: string;
  /** The dialler's promise of a nonce it has yet to send. */
  peerCommit?: string;
  /** We dialled with only a promise of ours. */
  committed?: boolean;
  /** Where an incoming connection came from. */
  address?: string;
  /** Where we dialled it, host and port. */
  target?: string;
  dialled?: { host: string; port: number };
  /** The second connection, for what is copied. */
  share?: WebSocket;
  mode?: 'known' | 'pair';
  peerReady?: boolean;
  myDecision?: boolean;
  theirDecision?: boolean;
  sas?: string;
  connected?: boolean;
  /** What it can do, as its hello or welcome says; a version without keyboard follow says nothing. */
  caps?: string[];
  /** The host that computer is, by mouse, as it says. */
  mice?: Map<string, number>;
  /** Its monitors, if it lets them be moved from here. */
  monitors?: Monitor[];
  /** Waiting for it to say it has moved them. */
  arranged?: (error: string | null) => void;
  /** It asked for the change now waiting here. */
  arrangedHere?: boolean;
  /** Waiting for it to say the pointer is in place. */
  entering?: { id: number; done: (error: string | null) => void };
  /** Devices sent to it and not yet reported as there. */
  awaiting?: { units: string[]; late: ReturnType<typeof setTimeout> };
  /** What it last said it sent here: only those may it ask for back. */
  received?: { units: string[]; at: number };
  lastRx: number;
  timers: ReturnType<typeof setInterval>[];
  killTimer?: ReturnType<typeof setTimeout>;
  closeReason?: Reason;
  settle?: { resolve: () => void; reject: (e: Error) => void };
}

const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
/** How long a search for computers lets a new one pair with this one. */
const PAIR_WINDOW_MS = 5 * 60_000;
/** Incoming connections held at once, in all and from one address. */
const MAX_INCOMING = 8;
const MAX_FROM_ONE = 2;
/** How long a connection has to say who it is. */
const HANDSHAKE_MS = 10_000;
const MAX_SIGHTINGS = 256;
const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;
/** How long to wait before dialling a paired computer again. */
const REDIAL_MS = 5000;
/** What this version can do, told to the other computer. */
const CAPS = ['keyboard', 'arrange'];
/** Where on the same port the second connection goes. */
const SHARE_PATH = '/share';
const KEEP_MS = 15_000;
const DEFAULT_ARRIVAL_MS = 6000;
/** How long after handing the devices over the other computer may ask for the keyboard back. */
const RETURN_MS = 10_000;

export class NetworkFlowEngine implements FlowEngine {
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
  private searchingSince = 0;
  private searchExpired = false;
  private error: string | null = null;
  private devices: FlowDevice[] = [];
  /** Devices sent to another computer, by unit id. */
  private away = new Map<string, { kind: FlowDevice['kind']; name: string }>();
  private readonly watchers = new Set<() => void>();
  private channels: Record<string, number>;
  private screens: Display[] = [];
  private handoffs = 0;
  private monitors: Monitor[] | null = null;
  private arranging: { until: number; owners: string[]; offsets: Record<string, Point>; timer: ReturnType<typeof setTimeout> } | null = null;
  private layouts: Record<string, Layout>;
  private enabled: boolean;
  private readonly dialled = new Map<string, number>();
  private readonly unheard = new Map<string, { at: number; backoff: Backoff }>();
  private readonly dialling = new Set<string>();
  private dialTimer: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly listenBackoff: Backoff;
  private listenFailed = false;
  private disposed = false;
  /** Paired computers that no longer accept us; left alone until the user connects by hand. */
  private readonly refused = new Set<string>();

  private constructor(private readonly opts: NetworkEngineOptions, readonly identity: Identity) {
    for (const p of opts.store.loadPinned()) this.pinned.set(p.id, p);
    this.channels = opts.store.loadChannels();
    this.layouts = opts.store.loadLayouts();
    this.enabled = opts.store.loadEnabled();
    this.listenBackoff = new Backoff(opts.retryMs ?? 1000, 30_000);
    this.publish();
  }

  private caps(): string[] {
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

  // ---- FlowEngine ----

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
    this.discovery?.stop();
    this.discovery = null;
    this.start();
  }

  setDevices(devices: FlowDevice[]): void {
    // Only a return counts: a device just sent still reads as here until its link drops.
    for (const d of devices) {
      if (d.online && this.devices.some((o) => o.id === d.id && !o.online)) this.away.delete(d.id);
    }
    this.devices = devices.map((d) => ({ ...d, channelNames: d.channelNames ?? this.devices.find((o) => o.id === d.id)?.channelNames }));
    let changed = false;
    for (const d of devices) {
      if (this.channels[d.id] !== d.host) {
        this.channels[d.id] = d.host;
        changed = true;
      }
    }
    if (changed) {
      this.opts.store.saveChannels(this.channels);
      for (const l of this.links) if (l.connected) this.sendMice(l);
    }
    this.watchers.forEach((w) => w());
    this.publish();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.error = null;
    this.opts.store.saveEnabled(on);
    this.publish();
  }

  setScreens(screens: Display[]): void {
    this.screens = parseDisplays(screens);
    for (const l of this.links) if (l.connected) this.send(l, { t: 'screens', screens: this.screens });
    this.publish();
    void this.readMonitors();
  }

  private async readMonitors(): Promise<void> {
    if (!this.opts.arranger) return;
    this.monitors = await this.opts.arranger.read();
    for (const l of this.links) if (l.connected) this.sendMonitors(l);
    this.publish();
  }

  private sendMonitors(link: Link): void {
    if (link.caps?.includes('arrange')) this.send(link, { t: 'monitors', monitors: this.monitors ?? [] });
  }

  async arrange({ changes, offsets }: Arrangement): Promise<string | null> {
    if (this.arranging) return 'Another change of the monitors is waiting.';
    const owners = Object.keys(changes).filter((o) => changes[o]!.length);
    const links = owners.filter((o) => o !== '').map((o) => [...this.links].find((l) => l.connected && l.peerId === o));
    if (links.some((l) => !l)) return 'That computer is not connected.';
    if (!owners.length) {
      for (const [peerId, at] of Object.entries(offsets)) this.setLayout(peerId, at);
      return null;
    }
    const done: string[] = [];
    for (const owner of owners) {
      const error = owner === ''
        ? (this.opts.arranger ? await this.opts.arranger.apply(changes[owner]!) : 'This desktop does not let its monitors be moved.')
        : await this.askArrange(links[owners.filter((o) => o !== '').indexOf(owner)]!, changes[owner]!);
      if (error) {
        this.undo(done);
        return error;
      }
      done.push(owner);
    }
    const keepMs = this.opts.keepMs ?? KEEP_MS;
    this.arranging = { until: Date.now() + keepMs, owners, offsets, timer: setTimeout(() => this.revertArrangement(), keepMs) };
    await this.readMonitors();
    return null;
  }

  private askArrange(link: Link, changes: unknown): Promise<string | null> {
    return new Promise((resolve) => {
      const late = setTimeout(() => done('The other computer did not answer.'), this.opts.timeoutMs ?? 15_000);
      const done = (error: string | null) => {
        clearTimeout(late);
        link.arranged = undefined;
        resolve(error);
      };
      link.arranged = done;
      this.send(link, { t: 'arrange', changes });
    });
  }

  /** Puts back the monitors of these computers. */
  private undo(owners: string[]): void {
    for (const owner of owners) {
      if (owner === '') void this.opts.arranger?.revert().then(() => this.readMonitors());
      else for (const l of this.links) if (l.connected && l.peerId === owner) this.send(l, { t: 'revert' });
    }
  }

  keepArrangement(): void {
    const pending = this.arranging;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.arranging = null;
    for (const owner of pending.owners) {
      if (owner === '') this.opts.arranger?.keep();
      else for (const l of this.links) if (l.connected && l.peerId === owner) this.send(l, { t: 'keep' });
    }
    for (const [peerId, at] of Object.entries(pending.offsets)) this.setLayout(peerId, at);
    this.publish();
  }

  revertArrangement(): void {
    const pending = this.arranging;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.arranging = null;
    this.undo(pending.owners);
    this.publish();
  }

  /** Another computer asks for this one's monitors to be moved. It keeps or undoes it, else they go back. */
  private async onArrange(link: Link, changes: unknown): Promise<void> {
    const error = this.opts.arranger ? await this.opts.arranger.apply(parseChanges(changes)) : 'This desktop does not let its monitors be moved.';
    if (!error) link.arrangedHere = true;
    this.send(link, { t: 'arranged', error });
    if (!error) await this.readMonitors();
  }

  setLayout(peerId: string, at: Point): void {
    if (!this.pinned.has(peerId) || !Number.isFinite(at?.x) || !Number.isFinite(at?.y)) return;
    this.keepLayout(peerId, { offset: { x: Math.round(at.x), y: Math.round(at.y) }, at: Date.now() });
    for (const l of this.links) if (l.connected && l.peerId === peerId) this.sendLayout(l);
  }

  private keepLayout(peerId: string, change: Partial<Layout>): void {
    this.layouts[peerId] = { ...(this.layouts[peerId] ?? { screens: [], offset: null, at: 0 }), ...change };
    this.opts.store.saveLayouts(this.layouts);
    this.publish();
  }

  /** Where the other computer is from here; to it, we are the same distance the other way. */
  private sendLayout(link: Link): void {
    const layout = this.layouts[link.peerId!];
    if (layout?.offset) this.send(link, { t: 'layout', x: layout.offset.x, y: layout.offset.y, at: layout.at });
  }

  /** Sends the mouse to another computer, and the keyboard with it where that computer can have it. */
  async sendMouse(peerId: string): Promise<string | null> {
    const link = [...this.links].find((l) => l.connected && l.peerId === peerId);
    if (!link) return 'That computer is not connected.';
    const mouse = this.mouseFor(link);
    if (!mouse) return 'No mouse here can be switched.';
    const host = link.mice?.get(mouse.id);
    if (host === undefined) return 'Switch the mouse to that computer once with its button, so its channel is known.';
    if (host === mouse.host) return 'Both computers report the same channel.';
    if (!this.opts.switchHosts) return 'Switching is not available.';
    const keyboard = this.keyboardFor(link);
    const theirs = keyboard && this.keyboardChannel(link, keyboard);
    // The keyboard first: if it refuses, the mouse has not moved and the two stay together.
    const moves = [{ unit: mouse.id, host }];
    if (keyboard && theirs !== undefined) moves.unshift({ unit: keyboard.id, host: theirs });
    const { error, moved } = await this.opts.switchHosts(moves);
    if (!moved.includes(mouse.id)) {
      if (!keyboard || !moved.includes(keyboard.id)) return error ?? 'The mouse did not switch.';
      this.send(link, { t: 'moved', units: [keyboard.id] });
      this.send(link, { t: 'return', units: [keyboard.id] });
      return `${error ?? 'The mouse did not switch'}. The keyboard is being sent back; if it does not come, press its Easy-Switch key.`;
    }
    for (const d of this.devices) {
      if (moved.includes(d.id)) this.away.set(d.id, { kind: d.kind, name: link.peerName ?? '' });
    }
    this.publish();
    // Only a version that can answer is asked whether they arrived.
    if (link.caps?.includes('keyboard')) this.expect(link, moved);
    this.opts.onCrossed?.(peerId);
    if (keyboard && moves.length === 2 && !moved.includes(keyboard.id)) return 'The keyboard could not be reached, so typing stays where it is.';
    return error;
  }

  /**
   * The channel the other computer is for this keyboard, if it is another than ours: as it reports it, else
   * the one the keyboard itself names after that computer. One too old to send the keyboard back gets none.
   */
  private keyboardChannel(link: Link, keyboard: FlowDevice): number | undefined {
    if (!link.caps?.includes('keyboard')) return undefined;
    const name = link.peerName?.toLowerCase();
    const named = keyboard.channelNames?.findIndex((n) => n !== null && n.toLowerCase() === name);
    const host = link.mice?.get(keyboard.id) ?? (named === undefined || named < 0 ? undefined : named);
    return host === keyboard.host ? undefined : host;
  }

  /** Waits to hear that what was sent has arrived, and says so if it has not. */
  private expect(link: Link, units: string[]): void {
    clearTimeout(link.awaiting?.late);
    const late = setTimeout(() => this.arrived(link, []), (this.opts.arrivalTimeoutMs ?? DEFAULT_ARRIVAL_MS) + 2000);
    link.awaiting = { units, late };
    this.send(link, { t: 'moved', units });
  }

  private arrived(link: Link, units: string[]): void {
    const awaiting = link.awaiting;
    if (!awaiting) return;
    clearTimeout(awaiting.late);
    link.awaiting = undefined;
    // What did not get there is not known to be there.
    for (const unit of awaiting.units) if (!units.includes(unit)) this.away.delete(unit);
    this.publish();
    const missing = this.devices.filter((d) => awaiting.units.includes(d.id) && !units.includes(d.id)).map((d) => d.kind);
    if (missing.length) {
      this.report(`The ${missing.join(' and ')} did not arrive on ${link.peerName}. Press its Easy-Switch button.`);
    }
  }

  /** Resolves to those of `units` that are here, as soon as all are or when time is up. */
  private present(units: string[]): Promise<string[]> {
    const here = () => units.filter((u) => this.devices.some((d) => d.id === u && d.online));
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(late);
        this.watchers.delete(check);
        resolve(here());
      };
      const check = () => { if (here().length === units.length) done(); };
      const late = setTimeout(done, this.opts.arrivalTimeoutMs ?? DEFAULT_ARRIVAL_MS);
      this.watchers.add(check);
      check();
    });
  }

  private async onMoved(link: Link, units: string[]): Promise<void> {
    link.received = { units, at: Date.now() };
    this.opts.onExpect?.();
    this.send(link, { t: 'arrived', units: await this.present(units) });
  }

  /** The other computer could not send its mouse after its keyboard: give the keyboard back. */
  private async onReturn(link: Link, units: string[]): Promise<void> {
    const sent = link.received;
    // Only what it just sent, so that a device switched by hand is never pulled away.
    if (!sent || Date.now() - sent.at > RETURN_MS) return;
    const wanted = units.filter((u) => sent.units.includes(u));
    link.received = undefined;
    const moves = (await this.present(wanted)).flatMap((unit) => {
      const host = link.mice?.get(unit);
      return host === undefined ? [] : [{ unit, host }];
    });
    if (moves.length) await this.opts.switchHosts?.(moves);
  }

  /**
   * The pointer has been pushed across to another computer: put its pointer in place there, then move the
   * mouse. Nothing changes here unless the other computer says it is ready.
   */
  async handoff(peerId: string, to: Point): Promise<string | null> {
    if (!this.enabled) return 'Flow is off.';
    const link = [...this.links].find((l) => l.connected && l.peerId === peerId);
    const mouse = link && this.mouseFor(link);
    const host = mouse && link.mice?.get(mouse.id);
    // Without a way to move the mouse, the other pointer is left alone.
    if (!link || !mouse || host === undefined || host === mouse.host) return this.report(await this.sendMouse(peerId));
    if (link.entering) return 'A handoff is already under way.';
    this.error = null;
    const id = ++this.handoffs;
    const ready = await new Promise<string | null>((resolve) => {
      const late = setTimeout(() => link.entering?.done('The other computer did not answer.'), this.opts.enterTimeoutMs ?? 1500);
      link.entering = { id, done: (error) => { clearTimeout(late); link.entering = undefined; resolve(error); } };
      this.send(link, { t: 'enter', id, x: to.x, y: to.y });
    });
    return this.report(ready ?? await this.sendMouse(peerId));
  }

  /** A crossing has no button to answer to, so why it failed is shown with the computers. */
  private report(error: string | null): string | null {
    this.error = error;
    this.publish();
    return error;
  }

  private async onEnter(link: Link, id: number, to: Point): Promise<void> {
    const inside = this.screens.some((s) => to.x >= s.x && to.x < s.x + s.width && to.y >= s.y && to.y < s.y + s.height);
    let error: string | null = 'This computer cannot place the pointer.';
    if (!this.enabled) error = 'Flow is off on that computer.';
    else if (inside && this.opts.placePointer) {
      // Before the pointer lands, so that it is not sent straight back.
      this.opts.onArrival?.();
      error = await this.opts.placePointer(to).catch((e: Error) => e.message);
    }
    this.send(link, { t: 'entered', id, error });
  }

  /** The mouse here that the other computer knows, else the first one here. */
  private mouseFor(link?: Link): FlowMouse | undefined {
    const here = this.devices.filter((d) => d.kind === 'mouse' && d.online);
    const found = here.find((m) => link?.mice?.has(m.id)) ?? here[0];
    return found && { id: found.id, name: found.name, host: found.host };
  }

  private keyboardHere(): FlowSnapshot['keyboard'] {
    const keys = this.devices.filter((d) => d.kind === 'keyboard');
    const found = keys.find((k) => k.online) ?? keys[0];
    return found ? { name: found.name, here: found.online } : null;
  }

  /** The keyboard the other computer knows, else the first. It may be asleep, so it need not be online. */
  private keyboardFor(link: Link): FlowDevice | undefined {
    const all = this.devices.filter((d) => d.kind === 'keyboard');
    return all.find((k) => link.mice?.has(k.id)) ?? all[0];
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

  /** Note where a paired computer is, for when it is not heard. */
  private keepAddress(link: Link): void {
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

  confirmPairing(accept: boolean): void {
    const link = this.pairingLink;
    if (!link || !link.sas || link.myDecision !== undefined) return;
    link.myDecision = accept;
    this.send(link, { t: 'pair.decision', ok: accept });
    this.clearPairingPrompt(link);
    this.evaluate(link);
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

  private async begin(): Promise<void> {
    await this.watch();
    if (!this.discovering) return;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.searchExpired = true;
      this.publish();
    }, this.opts.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS);
  }

  /** Listen, announce ourselves and note who else is there. Safe to call again. */
  private async watch(): Promise<void> {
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
          discovery.stop();
          if (this.discovery === discovery) this.discovery = null;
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
  private redial(s: Sighting): void {
    if (this.pinned.get(s.id)?.fp !== s.fp || this.identity.id > s.id) return;
    if (this.pairingLink || this.refused.has(s.id) || [...this.links].some((l) => l.peerId === s.id)) return;
    if (Date.now() - (this.dialled.get(s.id) ?? 0) < REDIAL_MS) return;
    this.dialled.set(s.id, Date.now());
    void this.connectTo(s.address, s.port, s.id, true).catch(() => {
      // Seen again in a moment, and tried again then.
    });
  }

  /** Announcements can be lost, so a paired computer that is not heard is also tried where it was last. */
  private dialUnheard(): void {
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

  private stopDiscovery(): void {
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

  private onMessage(link: Link, msg: Record<string, unknown>): void {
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

  private onHandshake(link: Link, msg: Record<string, unknown>, replyWelcome: boolean): void {
    const nonce = typeof msg.nonce === 'string' && HEX32.test(msg.nonce) ? msg.nonce : undefined;
    const commit = replyWelcome && typeof msg.commit === 'string' && HEX64.test(msg.commit) ? msg.commit : undefined;
    if (typeof msg.id !== 'string' || typeof msg.name !== 'string' || (!nonce && !commit)) return this.closeLink(link, 'protocol');
    link.peerId = msg.id;
    link.peerName = msg.name.slice(0, 64);
    link.peerNonce = nonce;
    link.peerCommit = commit;
    if ([...this.links].some((l) => l !== link && l.peerId === link.peerId)) return this.closeLink(link, 'busy');
    link.caps = Array.isArray(msg.caps) ? msg.caps.slice(0, 8).filter((c): c is string => typeof c === 'string') : [];
    if (replyWelcome) this.send(link, { t: 'welcome', v: 2, id: this.identity.id, name: this.identity.name, nonce: link.nonce, caps: this.caps() });

    const pin = this.pinned.get(link.peerId);
    if (pin) {
      if (pin.fp !== link.peerFp) return this.closeLink(link, 'certificate-mismatch');
      link.mode = 'known';
      this.send(link, { t: 'ready' });
      return this.evaluate(link);
    }
    // It thinks we are paired and we are not: asking to pair again and again would only nag.
    if (msg.known === true) return this.closeLink(link, 'pairing-mismatch');
    if (replyWelcome) {
      if (!commit) return this.closeLink(link, 'outdated');
      // Nobody on the network can make this computer ask to pair unless it is looking for one.
      if (!this.discovering || Date.now() - this.searchingSince > PAIR_WINDOW_MS) return this.closeLink(link, 'not-searching');
    } else if (Number(msg.v) < 2) {
      return this.closeLink(link, 'outdated');
    }
    if (this.pairingLink) return this.closeLink(link, 'busy');
    link.mode = 'pair';
    this.pairingLink = link;
    this.pairingTimer = setTimeout(() => this.closeLink(link, 'pairing-timeout'), this.opts.pairingTimeoutMs ?? 60_000);
    if (!replyWelcome) {
      this.send(link, { t: 'reveal', nonce: link.nonce });
      this.showCode(link, link.nonce, nonce!);
    }
  }

  /** The dialler's nonce, which has to be the one it promised. */
  private onReveal(link: Link, nonce: unknown): void {
    if (link.role !== 'host' || link.mode !== 'pair' || link.sas) return;
    if (typeof nonce !== 'string' || !HEX32.test(nonce) || commitmentTo(nonce) !== link.peerCommit) return this.closeLink(link, 'protocol');
    link.peerNonce = nonce;
    this.showCode(link, nonce, link.nonce);
  }

  private showCode(link: Link, guestNonce: string, hostNonce: string): void {
    link.sas = computeSas(this.identity.fp, link.peerFp, guestNonce, hostNonce);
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
        // Paired: the search has found what it was for, and no further computer may ask.
        this.cancelDiscovery();
        this.markConnected(link);
      }
    }
  }

  private markConnected(link: Link): void {
    link.connected = true;
    this.unheard.delete(link.peerId!);
    link.settle?.resolve();
    link.settle = undefined;
    this.error = null;
    this.keepAddress(link);
    this.sendMice(link);
    this.send(link, { t: 'screens', screens: this.screens });
    this.sendMonitors(link);
    this.sendLayout(link);
    // The one that dialled opens the second connection, once the other says it is ready for it.
    if (link.role === 'host' && link.caps?.includes('share') && this.opts.onShareChannel) this.send(link, { t: 'share-ready' });
    // A computer paired just now is to be found again after a restart or a dropped link.
    this.start();
    this.publish();
  }

  private dialShare(link: Link): void {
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
  private acceptShare(ws: WebSocket, raw: Buffer | undefined): void {
    const fp = raw?.length ? fingerprintOfDer(raw) : null;
    const link = [...this.links].find((l) => l.connected && l.peerFp === fp && l.peerId && this.pinned.get(l.peerId)?.fp === fp);
    if (!link || !this.opts.onShareChannel) return ws.terminate();
    link.share?.terminate();
    link.share = ws;
    ws.on('error', () => {});
    ws.on('close', () => { if (link.share === ws) link.share = undefined; });
    this.opts.onShareChannel({ id: link.peerId!, name: link.peerName ?? '' }, ws);
  }

  private sendMice(link: Link): void {
    const mice = Object.entries(this.channels).slice(0, 8).map(([id, host]) => ({ id, host }));
    this.send(link, { t: 'mice', mice });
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
    // An older version cannot read a promise of a nonce, and calls it unexpected.
    if (link.committed && !link.peerId && link.closeReason === 'protocol') link.closeReason = 'outdated';
    link.timers.forEach(clearInterval);
    link.share?.terminate();
    link.arranged?.('The other computer disconnected.');
    // It can no longer keep or undo; what it changed here goes back when the time is up.
    if (link.peerId && this.arranging?.owners.includes(link.peerId)) this.revertArrangement();
    this.links.delete(link);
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

  private send(link: Link, msg: object): void {
    if (link.ws.readyState === WebSocket.OPEN) link.ws.send(JSON.stringify(msg));
  }

  // ---- snapshot ----

  private publish(): void {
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
