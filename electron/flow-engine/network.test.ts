import net from 'node:net';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NetworkFlowEngine } from './network';
import { Arranger } from './arranger';
import { MemoryStore } from './store';
import { commitmentTo, computeSas, createIdentity } from './identity';
import WebSocket from 'ws';
import type { FlowSnapshot } from '../../shared/flow/types';

const live: NetworkFlowEngine[] = [];
type Moves = { unit: string; host: number }[];
const all = (moves: Moves) => ({ error: null, moved: moves.map((m) => m.unit) });
const mouseAt = (host: number) => ({ id: 'm1', name: 'Mouse', host, kind: 'mouse' as const, online: true });
const keysAt = (host: number, online = true) => ({ id: 'k1', name: 'Keys', host, kind: 'keyboard' as const, online });
async function make(name: string, store = new MemoryStore(), extra = {}) {
  const e = await NetworkFlowEngine.create({ name, store, port: 0, enableDiscovery: false, ...extra });
  live.push(e);
  // New computers may pair only with one that is looking.
  if (!('quiet' in extra)) e.startDiscovery();
  return { e, store };
}
afterEach(() => { live.splice(0).forEach((e) => e.dispose()); });

function waitFor(e: NetworkFlowEngine, pred: (s: FlowSnapshot) => boolean, ms = 5000): Promise<FlowSnapshot> {
  return new Promise((resolve, reject) => {
    if (pred(e.getSnapshot())) return resolve(e.getSnapshot());
    const t = setTimeout(() => { off(); reject(new Error('timeout waiting for snapshot')); }, ms);
    const off = e.subscribe((s) => { if (pred(s)) { clearTimeout(t); off(); resolve(s); } });
  });
}

const listen = (e: NetworkFlowEngine) => e.listen();

beforeAll(() => { /* identities are generated per engine; EC keys are fast */ });

describe('NetworkFlowEngine pairing', () => {
  it('shows the same SAS on both sides and pins on mutual confirmation', async () => {
    const a = await make('A');
    const b = await make('B');
    const port = await listen(b.e);
    const connected = a.e.connectTo('127.0.0.1', port);
    const [pa, pb] = await Promise.all([
      waitFor(a.e, (s) => s.pairing !== null),
      waitFor(b.e, (s) => s.pairing !== null)
    ]);
    expect(pa.pairing!.sas).toMatch(/^\d{6}$/);
    expect(pa.pairing!.sas).toBe(pb.pairing!.sas);
    expect(pa.pairing!.peerName).toBe('B');
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await waitFor(b.e, (s) => s.peers.some((p) => p.connected));
    expect(a.store.loadPinned().map((p) => p.id)).toEqual([b.e.identity.id]);
    expect(b.store.loadPinned()[0].fp).toBe(a.e.identity.fp);
  });

  it('closes and pins nothing when one side declines', async () => {
    const a = await make('A');
    const b = await make('B');
    const port = await listen(b.e);
    const connected = a.e.connectTo('127.0.0.1', port);
    connected.catch(() => {});
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(false);
    await expect(connected).rejects.toThrow();
    expect(a.store.loadPinned()).toEqual([]);
    expect(b.store.loadPinned()).toEqual([]);
  });

  it('reconnects without a prompt once pinned', async () => {
    const a = await make('A');
    const b = await make('B');
    const port = await listen(b.e);
    const first = a.e.connectTo('127.0.0.1', port);
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await first;
    // drop the link, then reconnect
    await a.e.connectTo('127.0.0.1', port, b.e.identity.id).then(
      () => { throw new Error('duplicate session should be refused while connected'); },
      () => {}
    );
    a.e.dispose();
    await waitFor(b.e, (s) => !s.peers.some((p) => p.connected), 8000);
    const a2 = await make('A', a.store);
    expect(a2.e.identity.id).toBe(a.e.identity.id);
    await a2.e.connectTo('127.0.0.1', port, b.e.identity.id);
    expect(a2.e.getSnapshot().pairing).toBeNull();
    expect(a2.e.getSnapshot().peers[0].connected).toBe(true);
  });

  it('reaches a paired computer that is not heard at its last address', async () => {
    const a = await make('A');
    const b = await make('B');
    const port = await listen(b.e);
    const first = a.e.connectTo('127.0.0.1', port);
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await first;
    expect(a.store.loadPinned()[0]).toMatchObject({ address: '127.0.0.1', port });
    expect(b.store.loadPinned()[0].address).toBe('127.0.0.1');
    a.e.dispose();
    await waitFor(b.e, (s) => !s.peers.some((p) => p.connected), 8000);
    const a2 = await make('A', a.store);
    await a2.e.connect(b.e.identity.id);
    expect(a2.e.getSnapshot().peers[0].connected).toBe(true);
    a2.e.dispose();
    b.e.dispose();
    const a3 = await make('A', a.store);
    await expect(a3.e.connect(b.e.identity.id)).rejects.toThrow(/Could not reach/);
  });

  /** Two computers paired, then stopped: each store knows where the other listens. */
  async function paired() {
    const a = await make('A');
    const b = await make('B');
    const portA = await listen(a.e);
    const portB = await listen(b.e);
    const first = a.e.connectTo('127.0.0.1', portB);
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await first;
    a.e.dispose();
    b.e.dispose();
    a.store.savePinned([{ ...a.store.loadPinned()[0]!, address: '127.0.0.1', port: portB }]);
    b.store.savePinned([{ ...b.store.loadPinned()[0]!, address: '127.0.0.1', port: portA }]);
    return { a: a.store, b: b.store, portA, portB };
  }

  it('dials the last address again by itself when the other is not heard', async () => {
    const stores = await paired();
    const a = await make('A', stores.a, { quiet: true, port: stores.portA, redialMs: 100 });
    const b = await make('B', stores.b, { quiet: true, port: stores.portB, redialMs: 100 });
    a.e.start();
    b.e.start();
    await waitFor(a.e, (s) => s.peers.some((p) => p.connected), 8000);
  });

  it('tries a busy port again until it is free', async () => {
    const stores = await paired();
    const other = net.createServer();
    await new Promise<void>((resolve) => other.listen(stores.portA, resolve));
    const problems: (string | null)[] = [];
    const a = await make('A', stores.a, { quiet: true, port: stores.portA, retryMs: 50, onProblem: (m: string | null) => problems.push(m) });
    a.e.start();
    await waitFor(a.e, (s) => s.error !== null);
    expect(problems.at(-1)).toContain(String(stores.portA));
    await new Promise((r) => other.close(r));
    await waitFor(a.e, (s) => s.error === null, 8000);
    expect(a.e.port).toBe(stores.portA);
  });

  it('rejects a pinned peer whose certificate changed', async () => {
    const a = await make('A');
    const b = await make('B');
    const port = await listen(b.e);
    const first = a.e.connectTo('127.0.0.1', port);
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await first;
    a.e.dispose();
    await waitFor(b.e, (s) => !s.peers.some((p) => p.connected), 8000);
    // Same id, different certificate: an impostor.
    const impostorStore = new MemoryStore();
    const imp = await make('A', impostorStore);
    impostorStore.saveIdentity({ ...imp.e.identity, id: a.e.identity.id });
    imp.e.dispose();
    const imp2 = await make('A', impostorStore);
    await expect(imp2.e.connectTo('127.0.0.1', port)).rejects.toThrow(/certificate/i);
  });
});

describe('NetworkFlowEngine pairing defences', () => {
  // Making a certificate is slow, and the time limits below must not be spent on it.
  let made: ReturnType<typeof createIdentity> | undefined;
  /** A dialler written by hand, so that it can misbehave. */
  async function stranger(port: number, id = 'stranger') {
    const me = await (made ??= createIdentity('X'));
    const ws = new WebSocket(`wss://127.0.0.1:${port}`, { cert: me.cert, key: me.key, rejectUnauthorized: false });
    const got: { t: string }[] = [];
    ws.on('message', (d) => got.push(JSON.parse(d.toString())));
    const closed = new Promise<number>((resolve) => ws.on('close', resolve));
    await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
    const say = (m: object) => ws.send(JSON.stringify(m));
    return { ws, got, closed, say, hello: (extra: object) => say({ t: 'hello', v: 2, id, name: 'X', ...extra }) };
  }
  const nonce = 'a'.repeat(32);

  it('shows a code only for the nonce that was promised before the reply', async () => {
    const b = await make('B');
    const s = await stranger(await listen(b.e));
    s.hello({ commit: commitmentTo(nonce) });
    await new Promise((r) => setTimeout(r, 200));
    expect(b.e.getSnapshot().pairing).toBeNull();
    // A man in the middle would pick another one here, having seen B's.
    s.say({ t: 'reveal', nonce: 'b'.repeat(32) });
    expect(await s.closed).toBe(4002);
    expect(b.e.getSnapshot().pairing).toBeNull();
  });

  it('turns away a dialler that names its nonce outright', async () => {
    const b = await make('B');
    const s = await stranger(await listen(b.e));
    s.hello({ nonce });
    expect(await s.closed).toBe(4008);
  });

  it('does not ask to pair while it is not looking for computers', async () => {
    const a = await make('A');
    const b = await make('B', new MemoryStore(), { quiet: true });
    await expect(a.e.connectTo('127.0.0.1', await listen(b.e))).rejects.toThrow(/Add computer/);
    expect(b.e.getSnapshot().pairing).toBeNull();
  });

  it('closes a connection that never says who it is, and holds only a few from one place', async () => {
    const b = await make('B', new MemoryStore(), { handshakeTimeoutMs: 1500 });
    const port = await listen(b.e);
    const first = await stranger(port), second = await stranger(port), third = await stranger(port);
    expect(await third.closed).toBe(1006);
    expect(await first.closed).toBe(4005);
    expect(await second.closed).toBe(4005);
  });

  it('stops searching once paired', async () => {
    const a = await make('A');
    const b = await make('B');
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await waitFor(b.e, (s) => s.state === 'idle');
  });
});

describe('NetworkFlowEngine identity', () => {
  it('leaves Flow off where the saved identity was damaged', async () => {
    const store = new MemoryStore();
    store.damaged = (file) => file === 'identity.json';
    const a = await make('A', store);
    expect(store.loadEnabled()).toBe(false);
    expect(a.e.getSnapshot().enabled).toBe(false);
  });
});

describe('NetworkFlowEngine resume', () => {
  it('goes on searching after sleep, with one timer for what is no longer heard', async () => {
    const a = await make('A', new MemoryStore(), { enableDiscovery: true, discoveryPort: 40000 + Math.floor(Math.random() * 9000), discoveryTarget: '127.0.0.1' });
    const inside = a.e as unknown as { discovery: unknown };
    await vi.waitFor(() => expect(inside.discovery).not.toBeNull());
    const timers = vi.spyOn(global, 'clearInterval');
    a.e.resume();
    await vi.waitFor(() => expect(inside.discovery).not.toBeNull());
    expect(timers).toHaveBeenCalled();
    timers.mockRestore();
  });
});

describe('computeSas', () => {
  it('is symmetric in the fingerprints and depends on nonces', () => {
    const n1 = 'a'.repeat(32), n2 = 'b'.repeat(32);
    expect(computeSas('x', 'y', n1, n2)).toBe(computeSas('y', 'x', n1, n2));
    expect(computeSas('x', 'y', n1, n2)).not.toBe(computeSas('x', 'z', n1, n2));
  });
});

describe('NetworkFlowEngine mouse', () => {
  async function paired(switched: [string, number][]) {
    const a = await make('A', new MemoryStore(), { switchHosts: async (moves: Moves) => { switched.push(...moves.map((m): [string, number] => [m.unit, m.host])); return all(moves); } });
    const b = await make('B');
    // B is host 0 for this mouse, and has said so since the mouse was last there.
    b.e.setDevices([mouseAt(0)]);
    b.e.setDevices([]);
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    return { a, b };
  }

  it('sends the mouse to the channel the other computer reported', async () => {
    const switched: [string, number][] = [];
    const { a, b } = await paired(switched);
    a.e.setDevices([mouseAt(1)]);
    const snapshot = await waitFor(a.e, (s) => s.peers.some((p) => p.host === 0));
    expect(snapshot.mouse?.host).toBe(1);
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(switched).toEqual([['m1', 0]]);
  });

  it('does not switch without a mouse, a channel or a connection', async () => {
    const switched: [string, number][] = [];
    const { a, b } = await paired(switched);
    expect(await a.e.sendMouse(b.e.identity.id)).toMatch(/No mouse/);
    a.e.setDevices([{ ...mouseAt(1), id: 'other' }]);
    expect(await a.e.sendMouse(b.e.identity.id)).toMatch(/once/);
    expect(await a.e.sendMouse('nobody')).toMatch(/not connected/);
    expect(switched).toEqual([]);
  });
});

describe('NetworkFlowEngine screens', () => {
  it('shares monitors and mirrors where one computer puts the other', async () => {
    const a = await make('A');
    const b = await make('B');
    a.e.setScreens([{ x: 0, y: 0, width: 2560, height: 1080, label: 'wide' }]);
    b.e.setScreens([{ x: 0, y: 0, width: 1920, height: 1080, label: 'pc' }]);
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await waitFor(a.e, (s) => s.peers.some((p) => p.screens?.[0].label === 'pc'));
    a.e.setLayout(b.e.identity.id, { x: 300, y: -1080 });
    const seen = await waitFor(b.e, (s) => s.peers.some((p) => p.offset !== null));
    expect(seen.peers[0].offset).toEqual({ x: -300, y: 1080 });
    expect(seen.peers[0].screens?.[0].label).toBe('wide');
  });
});

describe('NetworkFlowEngine handoff', () => {
  async function pair(bOptions: Record<string, unknown> = {}) {
    const log: string[] = [];
    const options = (name: string) => ({
      switchHosts: async (moves: Moves) => { log.push(...moves.map((m) => `${name} switches to ${m.host}`)); return all(moves); },
      placePointer: async (at: { x: number; y: number }) => { log.push(`${name} places ${at.x},${at.y}`); return null; },
      onArrival: () => { log.push(`${name} arrival`); },
      enterTimeoutMs: 500
    });
    const a = await make('A', new MemoryStore(), options('A'));
    const b = await make('B', new MemoryStore(), { ...options('B'), ...bOptions });
    for (const [x, host] of [[a, 1], [b, 0]] as const) {
      x.e.setScreens([{ x: 0, y: 0, width: 1920, height: 1080, label: 's' }]);
      x.e.setDevices([mouseAt(host)]);
    }
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await Promise.all([a, b].map((x) => waitFor(x.e, (s) => s.peers.some((p) => p.host !== null && p.screens !== null))));
    return { a, b, log };
  }

  it('places the pointer there before moving the mouse, in both directions', async () => {
    const { a, b, log } = await pair();
    expect(await a.e.handoff(b.e.identity.id, { x: 24, y: 300 })).toBeNull();
    expect(log).toEqual(['B arrival', 'B places 24,300', 'A switches to 0']);
    log.length = 0;
    expect(await b.e.handoff(a.e.identity.id, { x: 1895, y: 300 })).toBeNull();
    expect(log).toEqual(['A arrival', 'A places 1895,300', 'B switches to 1']);
  });

  it('keeps the mouse when the other computer cannot take the pointer', async () => {
    const { a, b, log } = await pair({ placePointer: async () => 'no pointer' });
    expect(await a.e.handoff(b.e.identity.id, { x: 24, y: 300 })).toBe('no pointer');
    expect(await a.e.handoff(b.e.identity.id, { x: 9999, y: 300 })).toMatch(/cannot place/);
    expect(log.filter((l) => l.includes('switches'))).toEqual([]);
  });

  it('keeps the mouse when the other computer is slow or gone', async () => {
    const { a, b, log } = await pair({ placePointer: () => new Promise(() => {}) });
    expect(await a.e.handoff(b.e.identity.id, { x: 24, y: 300 })).toMatch(/did not answer/);
    b.e.dispose();
    await waitFor(a.e, (s) => !s.peers.some((p) => p.connected));
    expect(await a.e.handoff(b.e.identity.id, { x: 24, y: 300 })).toMatch(/not connected/);
    expect(log.filter((l) => l.includes('switches'))).toEqual([]);
  });
});

/** A has both devices; B has seen them before. `refuse` names a device A cannot switch. */
async function pair(refuse?: 'm1' | 'k1', bKnowsKeyboard = true, leaving?: (a: NetworkFlowEngine) => void, oldB = false) {
  let sender: NetworkFlowEngine | undefined;
  const log: string[] = [];
  const switcher = (name: string) => async (moves: Moves) => {
    const moved: string[] = [];
    for (const m of moves) {
      if (name === 'A' && m.unit === refuse) return { error: 'refused', moved };
      log.push(`${name} sends ${m.unit} to ${m.host}`);
      moved.push(m.unit);
    }
    if (name === 'A' && sender) leaving?.(sender);
    return { error: null, moved };
  };
  const options = (name: string) => ({ switchHosts: switcher(name), arrivalTimeoutMs: 300 });
  const a = await make('A', new MemoryStore(), options('A'));
  const b = await make('B', new MemoryStore(), options('B'));
  sender = a.e;
  if (oldB) vi.spyOn(b.e as unknown as { caps(): string[] }, 'caps').mockReturnValue(['keyboard', 'arrange']);
  b.e.setDevices(bKnowsKeyboard ? [mouseAt(0), keysAt(2)] : [mouseAt(0)]);
  b.e.setDevices([]);
  a.e.setDevices([mouseAt(1), keysAt(1)]);
  const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
  await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
  a.e.confirmPairing(true);
  b.e.confirmPairing(true);
  await connected;
  await waitFor(a.e, (s) => s.peers.some((p) => p.host === 0));
  return { a, b, log };
}

describe('NetworkFlowEngine keyboard follow', () => {
  it('sends the keyboard first, each to its own channel, and hears that both arrived', async () => {
    const { a, b, log } = await pair();
    expect(a.e.getSnapshot().peers[0].keyboard).toBe('follows');
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(log).toEqual(['A sends k1 to 2', 'A sends m1 to 0']);
    b.e.setDevices([mouseAt(0), keysAt(2)]);
    await new Promise((r) => setTimeout(r, 600));
    expect(a.e.getSnapshot().error).toBeNull();
  });

  it('names where the devices went until they are heard here again', async () => {
    const { a, b } = await pair();
    await a.e.sendMouse(b.e.identity.id);
    b.e.setDevices([mouseAt(0), keysAt(2)]);
    // The link has not dropped yet: still reading as here is not a return.
    a.e.setDevices([mouseAt(1), keysAt(1)]);
    expect(a.e.getSnapshot().away).toEqual({ mouse: 'B', keyboard: 'B' });
    a.e.setDevices([{ ...mouseAt(1), online: false }, keysAt(1, false)]);
    a.e.setDevices([mouseAt(1), keysAt(1, false)]);
    expect(a.e.getSnapshot().away).toEqual({ keyboard: 'B' });
  });

  // Windows drops a Bluetooth keyboard from the list as soon as it leaves, before the mouse has been sent.
  it('names where a keyboard went that left the list while the mouse was still being sent', async () => {
    const { a, b } = await pair(undefined, true, (engine) => engine.setDevices([mouseAt(1)]));
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(a.e.getSnapshot().away).toEqual({ mouse: 'B', keyboard: 'B' });
    // Listed again, it is back.
    a.e.setDevices([mouseAt(1), keysAt(1)]);
    expect(a.e.getSnapshot().away).toEqual({ mouse: 'B' });
  });

  it('says so when a keyboard that left the list does not arrive', async () => {
    const { a, b } = await pair(undefined, true, (engine) => engine.setDevices([mouseAt(1)]));
    await a.e.sendMouse(b.e.identity.id);
    b.e.setDevices([mouseAt(0)]);
    const s = await waitFor(a.e, (x) => x.error !== null);
    expect(s.error).toMatch(/keyboard did not arrive/);
  });

  it('says so when a device does not arrive', async () => {
    const { a, b } = await pair();
    await a.e.sendMouse(b.e.identity.id);
    b.e.setDevices([mouseAt(0)]);
    const s = await waitFor(a.e, (x) => x.error !== null);
    expect(s.error).toMatch(/keyboard did not arrive/);
  });

  it('moves the mouse alone when the other computer has not seen the keyboard', async () => {
    const { a, b, log } = await pair(undefined, false);
    expect(a.e.getSnapshot().peers[0].keyboard).toBe('stays');
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(log).toEqual(['A sends m1 to 0']);
  });

  it('moves nothing when the keyboard refuses', async () => {
    const { a, b, log } = await pair('k1');
    expect(await a.e.sendMouse(b.e.identity.id)).toBe('refused');
    expect(log).toEqual([]);
  });

  it('has the keyboard sent back when the mouse refuses after it left', async () => {
    const { a, b, log } = await pair('m1');
    b.e.setDevices([keysAt(2)]);
    expect(await a.e.sendMouse(b.e.identity.id)).toMatch(/sent back/);
    await new Promise((r) => setTimeout(r, 500));
    // B returns it to A's channel for it.
    expect(log).toEqual(['A sends k1 to 2', 'B sends k1 to 1']);
  });
});

describe('NetworkFlowEngine where the devices are', () => {
  type Pair = Awaited<ReturnType<typeof pair>>;
  const away = (e: NetworkFlowEngine, want: Record<string, string>) => vi.waitFor(() => expect(e.getSnapshot().away).toEqual(want));
  /** Both sent from A, and gone from there to B. */
  async function moved({ a, b }: Pair) {
    await a.e.sendMouse(b.e.identity.id);
    b.e.setDevices([mouseAt(0), keysAt(2)]);
    a.e.setDevices([]);
    await away(a.e, { mouse: 'B', keyboard: 'B' });
    await away(b.e, {});
  }

  it('reads as offline on both once switched off on the computer that has it', async () => {
    const both = await pair();
    await moved(both);
    both.b.e.setDevices([mouseAt(0)]);
    await away(both.a.e, { mouse: 'B' });
    await away(both.b.e, {});
    both.b.e.setDevices([]);
    await away(both.a.e, {});
    await away(both.b.e, {});
    // Switched on again, it is named again.
    both.b.e.setDevices([keysAt(2)]);
    await away(both.a.e, { keyboard: 'B' });
  });

  it('names the computer a device was switched to by hand, whichever notices first', async () => {
    const { a, b } = await pair();
    a.e.setDevices([mouseAt(1)]);
    b.e.setDevices([keysAt(2)]);
    await away(a.e, { keyboard: 'B' });
    // B has the mouse before A has dropped it.
    b.e.setDevices([keysAt(2), mouseAt(0)]);
    await new Promise((r) => setTimeout(r, 200));
    a.e.setDevices([]);
    await away(a.e, { mouse: 'B', keyboard: 'B' });
  });

  it('stops naming a computer that is no longer connected', async () => {
    const both = await pair();
    await moved(both);
    both.b.e.dispose();
    await away(both.a.e, {});
  });

  it('keeps naming an older computer, which does not say what it has', async () => {
    const { a, b } = await pair(undefined, true, undefined, true);
    await a.e.sendMouse(b.e.identity.id);
    b.e.setDevices([mouseAt(0), keysAt(2)]);
    a.e.setDevices([]);
    // Long enough to be told they arrived, before B loses them again.
    await new Promise((r) => setTimeout(r, 300));
    b.e.setDevices([]);
    await new Promise((r) => setTimeout(r, 600));
    await away(a.e, { mouse: 'B', keyboard: 'B' });
  });
});

describe('NetworkFlowEngine keyboard channel by name', () => {
  it('uses the channel the keyboard names after the other computer when that computer has not seen it', async () => {
    const sent: string[] = [];
    const a = await make('A', new MemoryStore(), { switchHosts: async (moves: Moves) => { sent.push(...moves.map((m) => `${m.unit}>${m.host}`)); return all(moves); } });
    const b = await make('Desk-PC');
    b.e.setDevices([mouseAt(0)]);
    a.e.setDevices([mouseAt(1), { ...keysAt(1), channelNames: ['DESK-PC', 'receiver', 'tablet'] }]);
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await waitFor(a.e, (s) => s.peers.some((p) => p.host === 0 && p.keyboard === 'follows'));
    // A later report without the names does not forget them.
    a.e.setDevices([mouseAt(1), keysAt(1)]);
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(sent).toEqual(['k1>0', 'm1>0']);
  });
});

describe('NetworkFlowEngine on and off', () => {
  it('stays off after a restart and crosses nothing while off', async () => {
    const store = new MemoryStore();
    const first = await make('A', store);
    first.e.setEnabled(false);
    const again = await make('A', store);
    expect(again.e.getSnapshot().enabled).toBe(false);
    expect(await again.e.handoff('anyone', { x: 0, y: 0 })).toBe('Flow is off.');
  });
});

describe('NetworkFlowEngine monitor arrangement', () => {
  const screenAt = (x: number) => ({ id: 'S', label: 'S', x, y: 0, width: 1920, height: 1080, rot: 0 as const });
  /** A computer with one monitor, which records where it was told to put it. */
  function desk() {
    let at = 0;
    const system = { read: async () => [screenAt(at)], write: async (c: { x: number }[]) => { at = c[0]!.x; return null; } };
    return { arranger: new Arranger(system, 600), where: () => at };
  }

  async function paired() {
    const da = desk(), db = desk();
    const a = await make('A', new MemoryStore(), { arranger: da.arranger, keepMs: 400 });
    const b = await make('B', new MemoryStore(), { arranger: db.arranger });
    a.e.setScreens([{ x: 0, y: 0, width: 1920, height: 1080, label: '' }]);
    b.e.setScreens([{ x: 0, y: 0, width: 1920, height: 1080, label: '' }]);
    const connected = a.e.connectTo('127.0.0.1', await listen(b.e));
    await Promise.all([waitFor(a.e, (s) => !!s.pairing), waitFor(b.e, (s) => !!s.pairing)]);
    a.e.confirmPairing(true);
    b.e.confirmPairing(true);
    await connected;
    await waitFor(a.e, (s) => !!s.peers[0]?.monitors);
    return { a, b, da, db, id: b.e.identity.id };
  }

  it('moves the other computer\'s monitor, and keeps it when told to', async () => {
    const { a, da, db, id } = await paired();
    expect(await a.e.arrange({ changes: { '': [{ id: 'S', x: 10, y: 0, rot: 0 }], [id]: [{ id: 'S', x: 20, y: 0, rot: 0 }] }, offsets: {} })).toBeNull();
    expect([da.where(), db.where()]).toEqual([10, 20]);
    expect(a.e.getSnapshot().arranging).not.toBeNull();
    a.e.keepArrangement();
    await new Promise((r) => setTimeout(r, 900));
    expect([da.where(), db.where()]).toEqual([10, 20]);
  });

  it('puts both back when nobody keeps the change, and when the other side goes away', async () => {
    const { a, b, da, db, id } = await paired();
    await a.e.arrange({ changes: { '': [{ id: 'S', x: 10, y: 0, rot: 0 }], [id]: [{ id: 'S', x: 20, y: 0, rot: 0 }] }, offsets: {} });
    await new Promise((r) => setTimeout(r, 900));
    expect([da.where(), db.where()]).toEqual([0, 0]);

    await a.e.arrange({ changes: { [id]: [{ id: 'S', x: 30, y: 0, rot: 0 }] }, offsets: {} });
    a.e.dispose();
    await new Promise((r) => setTimeout(r, 900));
    expect(db.where()).toBe(0);
    expect(b.e.getSnapshot().arranging).toBeNull();
  });
});
