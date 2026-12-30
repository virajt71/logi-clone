import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type WebSocket from 'ws';
import { afterEach, describe, expect, it } from 'vitest';
import { NetworkFlowEngine, type NetworkEngineOptions } from '../flow-engine/network';
import { MemoryStore } from '../flow-engine/store';
import { SHARE_DEFAULTS } from '../../shared/share/types';
import { readCopy } from '../platform/linux/clipboard';
import type { Clip, Clipboard } from './clipboard';
import { listFiles, refusal } from './files';
import { Sharing } from './sharing';
import { ShareChannel } from './transfer';

const temp: string[] = [];
const live: (() => void)[] = [];
const folder = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-'));
  temp.push(dir);
  return dir;
};
afterEach(() => {
  live.splice(0).forEach((stop) => stop());
  temp.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
});

const until = async (what: () => boolean, ms = 8000) => {
  for (const end = Date.now() + ms; !what();) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

function computer(name: string) {
  let hear: (clip: Clip | null) => void = () => {};
  const written: Clip[] = [];
  const clipboard: Clipboard = {
    watch: (on) => { hear = on; return () => { hear = () => {}; }; },
    write: async (clip) => { written.push(clip); hear(clip); },
    problem: async () => null
  };
  const dir = folder();
  const sharing = new Sharing({ clipboard, dir, echoMs: 100 });
  live.push(() => sharing.dispose());
  return { name, sharing, written, dir, copy: (clip: Clip | null) => hear(clip) };
}

async function pair(aShares = true) {
  const a = computer('A'), b = computer('B');
  const make = async (c: ReturnType<typeof computer>, shares: boolean) => {
    const attached: boolean[] = [];
    const extra: Partial<NetworkEngineOptions> = shares ? { onShareChannel: (peer, ws) => { c.sharing.attach(peer, ws); attached.push(true); } } : {};
    const engine = await NetworkFlowEngine.create({ name: c.name, store: new MemoryStore(), port: 0, enableDiscovery: false, ...extra });
    live.push(() => engine.dispose());
    engine.startDiscovery();
    await c.sharing.apply(SHARE_DEFAULTS);
    return { engine, attached };
  };
  const ea = await make(a, aShares), eb = await make(b, true);
  const connected = ea.engine.connectTo('127.0.0.1', await eb.engine.listen());
  await until(() => !!ea.engine.getSnapshot().pairing && !!eb.engine.getSnapshot().pairing);
  ea.engine.confirmPairing(true);
  eb.engine.confirmPairing(true);
  await connected;
  if (aShares) await until(() => ea.attached.length > 0 && eb.attached.length > 0);
  return { a, b, ea, eb, peerOfA: eb.engine.identity.id };
}

describe('sharing between two computers', () => {
  it('sends text and pictures as they are copied, and does not send back what arrived', async () => {
    const { a, b } = await pair();
    a.copy({ kind: 'text', text: 'hello — ✓' });
    await until(() => b.written.length === 1);
    expect(b.written[0]).toEqual({ kind: 'text', text: 'hello — ✓' });
    const png = Buffer.alloc(200_000, 7);
    await new Promise((r) => setTimeout(r, 200));
    b.copy({ kind: 'image', png });
    await until(() => a.written.length === 1);
    expect((a.written[0] as { png: Buffer }).png.equals(png)).toBe(true);
    await new Promise((r) => setTimeout(r, 400));
    expect([a.written.length, b.written.length]).toEqual([1, 1]);
  });

  it('keeps a secret copy and a paused clipboard to itself', async () => {
    const { a, b } = await pair();
    a.copy(null);
    await a.sharing.apply({ ...SHARE_DEFAULTS, pausedUntil: Date.now() + 60_000 });
    a.copy({ kind: 'text', text: 'while paused' });
    await new Promise((r) => setTimeout(r, 400));
    expect(b.written).toEqual([]);
  });

  it('sends files and folders only on crossing over, whole and in place', async () => {
    const { a, b, peerOfA } = await pair();
    const from = folder();
    fs.mkdirSync(path.join(from, 'photos', 'empty'), { recursive: true });
    fs.writeFileSync(path.join(from, 'photos', 'big.bin'), Buffer.alloc(300_000, 3));
    fs.writeFileSync(path.join(from, 'photos', 'zero.txt'), '');
    fs.writeFileSync(path.join(from, 'note.txt'), 'note');
    try {
      fs.symlinkSync('/etc/hostname', path.join(from, 'photos', 'link'));
    } catch (e) {
      // Windows lets only administrators and developer mode make links.
      if (process.platform !== 'win32' || (e as NodeJS.ErrnoException).code !== 'EPERM') throw e;
    }
    a.copy({ kind: 'files', paths: [path.join(from, 'photos'), path.join(from, 'note.txt')] });
    await new Promise((r) => setTimeout(r, 300));
    expect(b.written).toEqual([]);
    a.sharing.crossed(peerOfA);
    await until(() => b.written.length === 1);
    const [photos, note] = (b.written[0] as { paths: string[] }).paths;
    expect(path.dirname(photos!)).toContain(b.dir);
    expect(fs.readFileSync(path.join(photos!, 'big.bin')).equals(Buffer.alloc(300_000, 3))).toBe(true);
    expect(fs.readdirSync(photos!).sort()).toEqual(['big.bin', 'empty', 'zero.txt']);
    expect(fs.readFileSync(note!, 'utf8')).toBe('note');
    expect(b.sharing.getSnapshot().notice).toMatchObject({ kind: 'received', from: 'A', detail: '2' });
    expect(fs.readdirSync(b.dir).some((n) => n.endsWith('.part'))).toBe(false);
  });

  it('sends a failed transfer again on the next crossing', async () => {
    const { a, b, peerOfA } = await pair();
    const from = folder();
    fs.writeFileSync(path.join(from, 'big'), Buffer.alloc(20_000_000));
    await b.sharing.apply({ ...SHARE_DEFAULTS, files: false });
    a.copy({ kind: 'files', paths: [path.join(from, 'big')] });
    a.sharing.crossed(peerOfA);
    await until(() => a.sharing.getSnapshot().notice?.kind === 'failed');
    await b.sharing.apply(SHARE_DEFAULTS);
    a.sharing.crossed(peerOfA);
    await until(() => b.written.length === 1);
  });

  it('drops a transfer nothing more arrives of, and its folder', async () => {
    const dir = folder();
    const ws = Object.assign(new EventEmitter(), { send: (_data: unknown, done?: () => void) => done?.() });
    const ended: (string | null)[] = [];
    new ShareChannel(ws as unknown as WebSocket, { dir, stallMs: 100, accepts: () => true, progress: () => {}, ended: (_p, error) => ended.push(error) });
    const say = (message: object) => ws.emit('message', Buffer.from(JSON.stringify(message)), false);
    say({ t: 'offer', n: 1, kind: 'files', total: 10, count: 1 });
    say({ t: 'entries', n: 1, entries: [{ path: 'a', size: 10, dir: false }] });
    ws.emit('message', Buffer.from([0, 0, 0, 1, 7, 7, 7]), true);
    await until(() => ended.length === 1);
    expect(ended).toEqual(['nothing more arrived']);
    await until(() => fs.readdirSync(dir).length === 0);
    ws.emit('close');
  });

  it('does not replace what was copied while files were on their way', async () => {
    const { a, b, peerOfA } = await pair();
    const from = folder();
    fs.writeFileSync(path.join(from, 'big'), Buffer.alloc(20_000_000));
    a.copy({ kind: 'files', paths: [path.join(from, 'big')] });
    a.sharing.crossed(peerOfA);
    await until(() => b.sharing.getSnapshot().transfers.length > 0);
    await b.sharing.apply({ ...SHARE_DEFAULTS, text: false });
    b.copy({ kind: 'text', text: 'mine' });
    await until(() => b.sharing.getSnapshot().ready !== null);
    expect(b.written).toEqual([]);
    await b.sharing.take();
    expect(b.written[0]!.kind).toBe('files');
  });

  it('leaves nothing behind when a transfer is cancelled or the other computer goes', async () => {
    const { a, b, ea, peerOfA } = await pair();
    const from = folder();
    fs.writeFileSync(path.join(from, 'big'), Buffer.alloc(40_000_000));
    a.copy({ kind: 'files', paths: [path.join(from, 'big')] });
    a.sharing.crossed(peerOfA);
    await until(() => b.sharing.getSnapshot().transfers.length > 0);
    b.sharing.cancel(b.sharing.getSnapshot().transfers[0]!.id);
    await until(() => b.sharing.getSnapshot().transfers.length === 0 && fs.readdirSync(b.dir).length === 0);

    a.copy({ kind: 'files', paths: [path.join(from, 'big'), from] });
    a.sharing.crossed(peerOfA);
    await until(() => b.sharing.getSnapshot().transfers.length > 0);
    ea.engine.dispose();
    await until(() => b.sharing.getSnapshot().transfers.length === 0 && fs.readdirSync(b.dir).length === 0);
    expect(b.written).toEqual([]);
  });

  it('opens no second connection with a computer that does not share', async () => {
    const { b, eb } = await pair(false);
    await new Promise((r) => setTimeout(r, 500));
    expect(eb.attached).toEqual([]);
    expect(b.written).toEqual([]);
  });
});

describe('what arrives from elsewhere', () => {
  const file = (p: string) => ({ path: p, size: 1, dir: false });
  it('is refused when a name could leave the folder or not be written everywhere', () => {
    for (const bad of ['../x', '/etc/passwd', 'a/../../x', 'C:\\x', 'a\\b', 'CON', 'nul.txt', 'trail.', 'x ', '', 'a//b']) {
      expect(refusal([file(bad)]), bad).not.toBeNull();
    }
    expect(refusal([file('A'), file('a')])).not.toBeNull();
    expect(refusal([file('a'), file('a/b')])).not.toBeNull();
    expect(refusal([file('missing/b')])).not.toBeNull();
    expect(refusal([{ path: 'd', size: 0, dir: true }, file('d/b.txt')])).toBeNull();
    expect(refusal([])).not.toBeNull();
    expect(refusal('junk')).not.toBeNull();
  });

  it('gives two copied files of one name names of their own', async () => {
    const one = folder(), two = folder();
    for (const d of [one, two]) fs.writeFileSync(path.join(d, 'a.txt'), d);
    expect((await listFiles([path.join(one, 'a.txt'), path.join(two, 'a.txt')])).entries.map((e) => e.path)).toEqual(['a.txt', 'a (2).txt']);
  });
});

// Wayland is Linux only, and its file addresses are not paths elsewhere.
describe.skipIf(process.platform === 'win32')('a Wayland copy', () => {
  const read = (values: Record<string, string>) => async (type: string) => (type in values ? Buffer.from(values[type]!) : null);
  it('is told apart by the types it offers', async () => {
    expect(await readCopy(['text/plain', 'x-kde-passwordManagerHint'], read({ 'text/plain': 'pw' }))).toBeNull();
    expect(await readCopy(['text/plain', 'application/x-kde-onlyReplaceEmpty'], read({ 'text/plain': 'old' }))).toBeUndefined();
    expect(await readCopy(['text/uri-list', 'text/plain'], read({ 'text/uri-list': 'file:///tmp/a%20b\r\n' }))).toEqual({ kind: 'files', paths: ['/tmp/a b'] });
    expect(await readCopy(['text/uri-list', 'text/plain'], read({ 'text/uri-list': 'https://x.test/\r\n', 'text/plain': 'https://x.test/' }))).toEqual({ kind: 'text', text: 'https://x.test/' });
    expect(await readCopy(['text/html', 'image/png'], read({ 'image/png': 'PNG' }))).toEqual({ kind: 'image', png: Buffer.from('PNG') });
  });
});
