import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NetworkFlowEngine } from './network';
import { MemoryStore } from './store';
import { computeSas } from './identity';
import type { FlowSnapshot } from '../../shared/flow/types';

const live: NetworkFlowEngine[] = [];
async function make(name: string, store = new MemoryStore(), extra = {}) {
  const e = await NetworkFlowEngine.create({ name, store, port: 0, enableDiscovery: false, ...extra });
  live.push(e);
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

describe('computeSas', () => {
  it('is symmetric in the fingerprints and depends on nonces', () => {
    const n1 = 'a'.repeat(32), n2 = 'b'.repeat(32);
    expect(computeSas('x', 'y', n1, n2)).toBe(computeSas('y', 'x', n1, n2));
    expect(computeSas('x', 'y', n1, n2)).not.toBe(computeSas('x', 'z', n1, n2));
  });
});

describe('NetworkFlowEngine mouse', () => {
  async function paired(switched: [string, number][]) {
    const a = await make('A', new MemoryStore(), { switchHost: async (id: string, host: number) => { switched.push([id, host]); return null; } });
    const b = await make('B');
    // B is host 0 for this mouse, and has said so since the mouse was last there.
    b.e.setMice([{ id: 'm1', name: 'Mouse', host: 0 }]);
    b.e.setMice([]);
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
    a.e.setMice([{ id: 'm1', name: 'Mouse', host: 1 }]);
    const snapshot = await waitFor(a.e, (s) => s.peers.some((p) => p.host === 0));
    expect(snapshot.mouse?.host).toBe(1);
    expect(await a.e.sendMouse(b.e.identity.id)).toBeNull();
    expect(switched).toEqual([['m1', 0]]);
  });

  it('does not switch without a mouse, a channel or a connection', async () => {
    const switched: [string, number][] = [];
    const { a, b } = await paired(switched);
    expect(await a.e.sendMouse(b.e.identity.id)).toMatch(/No mouse/);
    a.e.setMice([{ id: 'other', name: 'Mouse', host: 1 }]);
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
      switchHost: async (_id: string, host: number) => { log.push(`${name} switches to ${host}`); return null; },
      placePointer: async (at: { x: number; y: number }) => { log.push(`${name} places ${at.x},${at.y}`); return null; },
      onArrival: () => { log.push(`${name} arrival`); },
      enterTimeoutMs: 500
    });
    const a = await make('A', new MemoryStore(), options('A'));
    const b = await make('B', new MemoryStore(), { ...options('B'), ...bOptions });
    for (const [x, host] of [[a, 1], [b, 0]] as const) {
      x.e.setScreens([{ x: 0, y: 0, width: 1920, height: 1080, label: 's' }]);
      x.e.setMice([{ id: 'm1', name: 'Mouse', host }]);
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
