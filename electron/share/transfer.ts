/**
 * One connection's worth of sharing. A transfer is announced, listed, sent in pieces and checked against a
 * hash per file. Control messages are JSON text; a binary message is four bytes of transfer number and a piece.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type WebSocket from 'ws';
import { refusal, roomFor, type Entry } from './files';

export type Kind = 'text' | 'image' | 'files';

/** Kept under the connection's 64 KB message limit. */
const PIECE = 60 * 1024;
const BATCH = 40 * 1024;
/** Text and pictures are held in memory on both sides. */
export const MAX_CLIP = 100 * 1024 * 1024;

export type Source = { data: Buffer } | { entries: Entry[]; sources: string[] };

export type Received =
  | { kind: 'text' | 'image'; data: Buffer }
  | { kind: 'files'; paths: string[] };

export interface Progress {
  number: number;
  incoming: boolean;
  kind: Kind;
  name: string;
  done: number;
  total: number;
}

export interface ChannelHooks {
  /** Where files arrive. */
  dir: string;
  accepts(kind: Kind): boolean;
  progress(p: Progress): void;
  /** A transfer ended: with `error` null when it arrived whole. */
  ended(p: Progress, error: string | null, received?: Received): void;
  /** An incoming one began. */
  began?(p: Progress): void;
  /** How long an incoming transfer may go without anything arriving. */
  stallMs?: number;
}

const STALL_MS = 60_000;

interface Incoming extends Progress {
  entries: Entry[];
  started: boolean;
  chunks: Buffer[];
  folder?: string;
  at: number;
  written: number;
  file?: fs.promises.FileHandle;
  hash: crypto.Hash;
  /** When something of it last arrived. */
  heard: number;
}

export class ShareChannel {
  private next = 0;
  private readonly outgoing = new Map<number, Progress & { stop?: boolean; refused?: string }>();
  private readonly incoming = new Map<number, Incoming>();
  /** Messages are dealt with one at a time, in the order they came. */
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly ws: WebSocket, private readonly hooks: ChannelHooks) {
    ws.on('message', (data, binary) => {
      this.queue = this.queue.then(() => this.receive(data as Buffer, binary)).catch(async (e: Error) => {
        // A disk that refused, or a message that makes no sense: give up what was arriving.
        console.warn(`[share] ${e.message}`);
        for (const t of [...this.incoming.values()]) await this.refuse(t, 'it could not be written there');
      });
    });
    const stall = hooks.stallMs ?? STALL_MS;
    const stalled = setInterval(() => {
      for (const t of [...this.incoming.values()]) {
        if (Date.now() - t.heard <= stall) continue;
        t.heard = Date.now();
        this.queue = this.queue.then(() => this.refuse(t, 'nothing more arrived'));
      }
    }, stall / 4);
    stalled.unref?.();
    ws.on('close', () => {
      clearInterval(stalled);
      for (const t of this.outgoing.values()) t.stop = true;
      this.queue = this.queue.then(async () => {
        for (const t of [...this.incoming.values()]) await this.drop(t, 'the connection was lost');
      });
    });
  }

  private say(message: object): Promise<void> {
    return this.write(JSON.stringify(message));
  }

  /** Resolves when the piece has left, which holds the reading back to what the network takes. */
  private write(data: string | Buffer): Promise<void> {
    return new Promise((resolve, reject) => this.ws.send(data, (e) => (e ? reject(e) : resolve())));
  }

  /** Resolves to why it did not get there, or null. */
  async send(kind: Kind, source: Source): Promise<string | null> {
    const entries: Entry[] = 'data' in source ? [{ path: 'clip', size: source.data.length, dir: false }] : source.entries;
    const number = ++this.next;
    const total = entries.reduce((sum, e) => sum + e.size, 0);
    const t: Progress & { stop?: boolean; refused?: string } = { number, incoming: false, kind, name: 'data' in source ? '' : entries[0]!.path, done: 0, total };
    this.outgoing.set(number, t);
    const head = Buffer.alloc(4);
    head.writeUInt32BE(number);
    let error: string | null = null;
    try {
      await this.say({ t: 'offer', n: number, kind, total, count: entries.length });
      let batch: Entry[] = [];
      let length = 0;
      for (const e of entries) {
        const size = Buffer.byteLength(e.path) + 60;
        if (batch.length && length + size > BATCH) {
          await this.say({ t: 'entries', n: number, entries: batch });
          [batch, length] = [[], 0];
        }
        batch.push(e);
        length += size;
      }
      await this.say({ t: 'entries', n: number, entries: batch });
      for (let i = 0; i < entries.length && !t.stop; i++) {
        const e = entries[i]!;
        if (e.dir) continue;
        const hash = crypto.createHash('sha256');
        let sent = 0;
        const push = async (piece: Buffer) => {
          hash.update(piece);
          sent += piece.length;
          await this.write(Buffer.concat([head, piece]));
          t.done += piece.length;
          this.hooks.progress(t);
        };
        if ('data' in source) {
          for (let at = 0; at < source.data.length && !t.stop; at += PIECE) await push(source.data.subarray(at, at + PIECE));
        } else if (e.size) {
          // No more than was listed, should the file have grown since.
          for await (const piece of fs.createReadStream(source.sources[i]!, { highWaterMark: PIECE, end: e.size - 1 })) {
            if (t.stop) break;
            await push(piece as Buffer);
          }
        }
        if (t.stop) break;
        if (sent !== e.size) throw new Error(`“${e.path}” changed while it was being sent`);
        await this.say({ t: 'end', n: number, i, sha256: hash.digest('hex') });
      }
      if (t.stop) error = t.refused ?? 'cancelled';
      else await this.say({ t: 'done', n: number });
    } catch (e) {
      error = (e as Error).message;
      await this.say({ t: 'cancel', n: number, incoming: true }).catch(() => {});
    }
    this.outgoing.delete(number);
    this.hooks.ended(t, error);
    return error;
  }

  /** A newer copy makes text and pictures still on their way stale. */
  cancelClips(): void {
    for (const t of this.outgoing.values()) if (t.kind !== 'files') this.cancel(t.number, false);
  }

  cancel(number: number, incoming: boolean): void {
    if (!incoming) {
      const t = this.outgoing.get(number);
      if (!t) return;
      t.stop = true;
      void this.say({ t: 'cancel', n: number, incoming: true }).catch(() => {});
      return;
    }
    this.queue = this.queue.then(async () => {
      const t = this.incoming.get(number);
      if (!t) return;
      await this.say({ t: 'cancel', n: number, incoming: false }).catch(() => {});
      await this.drop(t, 'cancelled');
    });
  }

  private async drop(t: Incoming, error: string): Promise<void> {
    if (!this.incoming.delete(t.number)) return;
    await t.file?.close().catch(() => {});
    if (t.folder) await fs.promises.rm(t.folder, { recursive: true, force: true }).catch(() => {});
    this.hooks.ended(t, error);
  }

  private async refuse(t: Incoming, reason: string): Promise<void> {
    await this.say({ t: 'refuse', n: t.number, reason }).catch(() => {});
    await this.drop(t, reason);
  }

  private async receive(data: Buffer, binary: boolean): Promise<void> {
    if (binary) return data.length > 4 ? this.piece(data.readUInt32BE(0), data.subarray(4)) : undefined;
    const m = JSON.parse(data.toString()) as Record<string, unknown>;
    const n = m.n as number;
    if (!Number.isInteger(n)) return;
    const t = this.incoming.get(n);
    if (m.t === 'offer') {
      const kind = m.kind as Kind;
      const total = m.total as number;
      if (t || !['text', 'image', 'files'].includes(kind) || !Number.isSafeInteger(total) || total < 0 || this.incoming.size >= 4) return;
      const offer: Incoming = { number: n, incoming: true, kind, name: '', done: 0, total, entries: [], started: false, chunks: [], at: -1, written: 0, hash: crypto.createHash('sha256'), heard: Date.now() };
      this.incoming.set(n, offer);
      if (!this.hooks.accepts(kind)) return this.refuse(offer, 'sharing is off there');
      if (kind !== 'files' && total > MAX_CLIP) return this.refuse(offer, 'too large for the clipboard');
      return;
    }
    // "cancel" says which side of a transfer it means, as both sides number their own.
    if (m.t === 'refuse' || (m.t === 'cancel' && !m.incoming)) {
      const out = this.outgoing.get(n);
      if (out) {
        out.stop = true;
        if (typeof m.reason === 'string') out.refused = m.reason.slice(0, 200);
        if (typeof m.reason === 'string') console.warn(`[share] not taken: ${m.reason.slice(0, 200)}`);
      }
      return;
    }
    if (!t) return;
    t.heard = Date.now();
    if (m.t === 'cancel') return this.drop(t, 'cancelled');
    if (m.t === 'entries' && !t.started && Array.isArray(m.entries)) {
      t.entries.push(...(m.entries as Entry[]));
      return t.entries.length > 100_000 ? this.refuse(t, 'too many files') : undefined;
    }
    if (m.t === 'end') {
      if (!(await this.start(t))) return;
      await this.advance(t);
      const current = t.entries[t.at];
      if (!current || current.size !== t.written || t.hash.digest('hex') !== m.sha256) return this.refuse(t, 'a file arrived damaged');
      await t.file?.close();
      t.file = undefined;
      t.written = -1;
      return;
    }
    if (m.t === 'done') {
      if (!(await this.start(t))) return;
      // Folders at the end have nothing to bring them into being; every file must have ended.
      if (t.file) return this.refuse(t, 'not all of it arrived');
      while (t.kind === 'files' && t.entries[t.at + 1]?.dir) await fs.promises.mkdir(path.join(t.folder!, ...t.entries[++t.at]!.path.split('/')));
      if (t.done !== t.total || (t.kind === 'files' && t.at + 1 < t.entries.length)) return this.refuse(t, 'not all of it arrived');
      this.incoming.delete(n);
      if (t.kind !== 'files') return this.hooks.ended(t, null, { kind: t.kind, data: Buffer.concat(t.chunks) });
      const folder = t.folder!.replace(/\.part$/, '');
      await fs.promises.rename(t.folder!, folder);
      const tops = t.entries.filter((e) => !e.path.includes('/')).map((e) => path.join(folder, e.path));
      return this.hooks.ended(t, null, { kind: 'files', paths: tops });
    }
  }

  /** Checks the list once it is whole, before anything is written. */
  private async start(t: Incoming): Promise<boolean> {
    if (t.started) return true;
    const reason = refusal(t.entries) ?? (t.entries.reduce((sum, e) => sum + e.size, 0) === t.total &&
      (t.kind === 'files' || (t.entries.length === 1 && !t.entries[0]!.dir)) ? null : 'unreadable list');
    if (reason) {
      await this.refuse(t, reason);
      return false;
    }
    if (t.kind === 'files') {
      await fs.promises.mkdir(this.hooks.dir, { recursive: true });
      if (!(await roomFor(this.hooks.dir, t.total))) {
        await this.refuse(t, 'there is not enough room on the disk');
        return false;
      }
      t.folder = path.join(this.hooks.dir, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.part`);
      await fs.promises.mkdir(t.folder);
      t.name = t.entries[0]!.path;
    }
    t.started = true;
    this.hooks.began?.(t);
    return true;
  }

  /** Opens the next file that has something to come, making the folders and empty files before it. */
  private async advance(t: Incoming): Promise<void> {
    if (t.file || (t.at >= 0 && t.written >= 0)) return;
    while (++t.at < t.entries.length) {
      const e = t.entries[t.at]!;
      t.written = 0;
      t.hash = crypto.createHash('sha256');
      if (t.kind !== 'files') return;
      const target = path.join(t.folder!, ...e.path.split('/'));
      if (e.dir) await fs.promises.mkdir(target);
      else {
        // "wx": never over something already written.
        t.file = await fs.promises.open(target, 'wx');
        return;
      }
    }
  }

  private async piece(n: number, piece: Buffer): Promise<void> {
    const t = this.incoming.get(n);
    if (!t) return;
    t.heard = Date.now();
    if (!(await this.start(t))) return;
    await this.advance(t);
    const current = t.entries[t.at];
    if (!current || t.written + piece.length > current.size) return this.refuse(t, 'more arrived than was listed');
    if (t.file) await t.file.write(piece);
    else t.chunks.push(Buffer.from(piece));
    t.hash.update(piece);
    t.written += piece.length;
    t.done += piece.length;
    this.hooks.progress(t);
  }
}
