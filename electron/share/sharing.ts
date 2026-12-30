/**
 * What is copied here goes to the paired computers, and what they copy comes here. Text and pictures go at
 * once; files and folders wait until the person moves to another computer, as they can be large.
 */
import crypto from 'node:crypto';
import type WebSocket from 'ws';
import { SHARE_DEFAULTS, type ShareSettings, type ShareSnapshot, type Transfer } from '../../shared/share/types';
import type { Clip, Clipboard } from './clipboard';
import { clearOld, listFiles } from './files';
import { MAX_CLIP, ShareChannel, type Kind, type Progress, type Received } from './transfer';

/** Changes heard this soon after writing are our own, however the system re-encoded them. */
const ECHO_MS = 1500;
const SHOW_EVERY_MS = 200;

const hashOf = (clip: Clip) => crypto.createHash('sha256').update(clip.kind)
  .update(clip.kind === 'text' ? clip.text : clip.kind === 'image' ? clip.png : [...clip.paths].sort().join('\0')).digest('hex');

export interface SharingOptions {
  clipboard: Clipboard;
  /** Where files that arrive are put. */
  dir: string;
  onSnapshot?: (s: ShareSnapshot) => void;
  echoMs?: number;
}

export class Sharing {
  private settings: ShareSettings = { ...SHARE_DEFAULTS, on: false };
  private readonly peers = new Map<string, { name: string; channel: ShareChannel }>();
  private readonly transfers = new Map<string, Transfer>();
  private stopWatching: (() => void) | null = null;
  private problem: string | null = null;
  /** The last thing this clipboard was seen or made to hold. */
  private seen = '';
  private wrote = 0;
  /** How often the person has copied something, so that an arrival does not replace a newer copy. */
  private copies = 0;
  private readonly startedAt = new Map<string, number>();
  private files: { paths: string[]; sentTo: Set<string> } | null = null;
  private waiting: { from: string; clip: Clip } | null = null;
  private notice: ShareSnapshot['notice'] = null;
  private shown = 0;
  private showing: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly opts: SharingOptions) {}

  async apply(settings: ShareSettings): Promise<void> {
    this.settings = { ...SHARE_DEFAULTS, ...settings };
    this.problem = await this.opts.clipboard.problem();
    if (this.settings.on && !this.problem) {
      this.stopWatching ??= this.opts.clipboard.watch((clip) => this.copied(clip));
    } else {
      this.stopWatching?.();
      this.stopWatching = null;
      this.files = null;
    }
    this.publish();
  }

  start(): void {
    void clearOld(this.opts.dir);
  }

  dispose(): void {
    this.stopWatching?.();
    this.stopWatching = null;
    clearTimeout(this.showing);
  }

  private allows(kind: Kind): boolean {
    const s = this.settings;
    return s.on && !this.problem && Date.now() >= s.pausedUntil && (kind === 'text' ? s.text : kind === 'image' ? s.images : s.files);
  }

  private copied(clip: Clip | null): void {
    if (Date.now() - this.wrote < (this.opts.echoMs ?? ECHO_MS)) return;
    this.copies++;
    // Marked secret: whatever was to be sent is no longer what is on the clipboard.
    if (!clip) {
      this.seen = '';
      this.files = null;
      return;
    }
    const hash = hashOf(clip);
    if (hash === this.seen) return;
    this.seen = hash;
    this.files = clip.kind === 'files' ? { paths: clip.paths, sentTo: new Set() } : null;
    if (this.waiting) {
      this.waiting = null;
      this.publish();
    }
    if (clip.kind === 'files' || !this.allows(clip.kind)) return;
    const data = clip.kind === 'text' ? Buffer.from(clip.text, 'utf8') : clip.png;
    if (data.length > MAX_CLIP) return;
    for (const { channel } of this.peers.values()) {
      channel.cancelClips();
      void channel.send(clip.kind, { data });
    }
  }

  /** The person has moved to this computer: what was copied as files goes along. */
  crossed(peerId: string): void {
    const peer = this.peers.get(peerId);
    const files = this.files;
    if (!peer || !files || files.sentTo.has(peerId) || !this.allows('files')) return;
    files.sentTo.add(peerId);
    void listFiles(files.paths)
      .then((source) => (source.entries.length ? peer.channel.send('files', source) : null))
      // One the person cancelled is not sent again; one that failed is, on the next crossing.
      .then((error) => { if (error && error !== 'cancelled') files.sentTo.delete(peerId); })
      .catch((e: Error) => {
        files.sentTo.delete(peerId);
        this.say('failed', peer.name, e.message);
      });
  }

  /** A second connection to a paired computer, open until it closes. */
  attach(peer: { id: string; name: string }, ws: WebSocket): void {
    const key = (p: Progress) => `${peer.id}:${p.incoming ? 'in' : 'out'}:${p.number}`;
    const show = (p: Progress) => {
      if (p.kind !== 'files') return;
      this.transfers.set(key(p), { id: key(p), name: p.name, peer: peer.name, incoming: p.incoming, done: p.done, total: p.total });
      this.publishSoon();
    };
    const channel = new ShareChannel(ws, {
      dir: this.opts.dir,
      accepts: (kind) => this.allows(kind),
      began: (p) => {
        this.startedAt.set(key(p), this.copies);
        show(p);
      },
      progress: show,
      ended: (p, error, received) => {
        const copiesThen = this.startedAt.get(key(p));
        this.startedAt.delete(key(p));
        const listed = this.transfers.delete(key(p));
        if (received) void this.arrived(peer.name, received, copiesThen).catch((e: Error) => this.say('failed', peer.name, e.message));
        else if (error && error !== 'cancelled' && p.kind === 'files') this.say('failed', peer.name, error);
        if (listed) this.publish();
      }
    });
    this.peers.set(peer.id, { name: peer.name, channel });
    ws.on('close', () => { if (this.peers.get(peer.id)?.channel === channel) this.peers.delete(peer.id); });
  }

  private async arrived(from: string, received: Received, copiesThen: number | undefined): Promise<void> {
    const clip: Clip = received.kind === 'files' ? { kind: 'files', paths: received.paths }
      : received.kind === 'image' ? { kind: 'image', png: received.data } : { kind: 'text', text: received.data.toString('utf8') };
    if (hashOf(clip) === this.seen) return;
    if (copiesThen !== this.copies) {
      // Something newer was copied here meanwhile; it is not replaced unasked.
      this.waiting = { from, clip };
      return this.publish();
    }
    await this.write(clip);
    if (clip.kind === 'files') this.say('received', from, String(clip.paths.length));
  }

  private async write(clip: Clip): Promise<void> {
    this.seen = hashOf(clip);
    this.wrote = Date.now();
    this.files = null;
    await this.opts.clipboard.write(clip);
    this.wrote = Date.now();
  }

  async take(): Promise<void> {
    const waiting = this.waiting;
    if (!waiting) return;
    this.waiting = null;
    await this.write(waiting.clip);
    this.publish();
  }

  cancel(id: string): void {
    const [peerId, way, number] = id.split(':');
    this.peers.get(peerId!)?.channel.cancel(Number(number), way === 'in');
  }

  private say(kind: 'received' | 'failed', from: string, detail: string): void {
    this.notice = { id: (this.notice?.id ?? 0) + 1, kind, from, detail };
    this.publish();
  }

  getSnapshot(): ShareSnapshot {
    return {
      problem: this.problem,
      transfers: [...this.transfers.values()],
      ready: this.waiting && { from: this.waiting.from },
      notice: this.notice
    };
  }

  private publish(): void {
    clearTimeout(this.showing);
    this.showing = undefined;
    this.shown = Date.now();
    this.opts.onSnapshot?.(this.getSnapshot());
  }

  /** Progress comes many times a second; the window is told a few times. */
  private publishSoon(): void {
    if (this.showing) return;
    const wait = SHOW_EVERY_MS - (Date.now() - this.shown);
    if (wait <= 0) return this.publish();
    this.showing = setTimeout(() => this.publish(), wait);
  }
}
