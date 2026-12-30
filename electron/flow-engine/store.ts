import fs from 'node:fs';
import path from 'node:path';
import { parseDisplays, type Display, type Point } from '../../shared/flow/layout';
import { readJsonFile, writeFileAtomic } from '../atomic';
import { fingerprintOfPem, type Identity } from './identity';

export interface PinnedPeer {
  id: string;
  name: string;
  fp: string;
  /** Where it was last connected, to try when it has not been heard. */
  address?: string;
  port?: number;
}

function isValidIdentity(value: unknown): value is Identity {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || !v.id || typeof v.name !== 'string' ||
      typeof v.cert !== 'string' || !v.cert || typeof v.key !== 'string' || !v.key ||
      typeof v.fp !== 'string' || !v.fp) {
    return false;
  }
  try {
    return fingerprintOfPem(v.cert) === v.fp;
  } catch {
    return false;
  }
}

function isValidPinned(value: unknown): value is PinnedPeer {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && v.id.length > 0 && typeof v.name === 'string' && typeof v.fp === 'string' && v.fp.length > 0;
}

export interface Layout {
  screens: Display[];
  offset: Point | null;
  /** When it was placed, so that the newer of the two computers' arrangements wins. */
  at: number;
}

/** Persistence for our identity and pinned peers. Tests use MemoryStore. */
export interface FlowStore {
  loadIdentity(): Identity | null;
  saveIdentity(identity: Identity): void;
  loadPinned(): PinnedPeer[];
  savePinned(peers: PinnedPeer[]): void;
  /** The Easy-Switch host this computer is, by mouse, remembered for when the mouse is elsewhere. */
  loadChannels(): Record<string, number>;
  saveChannels(channels: Record<string, number>): void;
  /** Each paired computer's monitors and where they were put. */
  loadLayouts(): Record<string, Layout>;
  saveLayouts(layouts: Record<string, Layout>): void;
  /** Whether crossing is switched on. */
  loadEnabled(): boolean;
  saveEnabled(on: boolean): void;
  /** Whether this file was found damaged and moved aside. */
  damaged?(file: string): boolean;
}

export class MemoryStore implements FlowStore {
  damaged(_file: string): boolean { return false; }
  private identity: Identity | null = null;
  private pinned: PinnedPeer[] = [];
  private channels: Record<string, number> = {};
  private layouts: Record<string, Layout> = {};
  loadLayouts() { return this.layouts; }
  saveLayouts(l: Record<string, Layout>) { this.layouts = l; }
  private enabled = true;
  loadEnabled() { return this.enabled; }
  saveEnabled(on: boolean) { this.enabled = on; }
  loadChannels() { return this.channels; }
  saveChannels(c: Record<string, number>) { this.channels = c; }
  loadIdentity() { return this.identity; }
  saveIdentity(i: Identity) { this.identity = i; }
  loadPinned() { return this.pinned; }
  savePinned(p: PinnedPeer[]) { this.pinned = p; }
}

/** JSON file store. The identity file holds a private key, so it is written owner-only (best effort on Windows). */
export class FileStore implements FlowStore {
  private readonly broken = new Set<string>();
  constructor(private readonly dir: string, private readonly report: (message: string) => void = () => {}) {
    fs.mkdirSync(dir, { recursive: true });
  }
  damaged(file: string): boolean { return this.broken.has(file); }
  private read<T>(file: string, fallback: T, valid?: (value: unknown) => boolean): T {
    const read = readJsonFile(`${this.dir}/${file}`, valid);
    if (read.status === 'ok') return read.value as T;
    if (read.status === 'corrupt') {
      this.broken.add(file);
      this.report(`A saved Flow file was damaged. A copy was kept as ${path.basename(read.movedTo)}.`);
    }
    if (read.status === 'unreadable') this.report(`A saved Flow file cannot be read: ${read.error}`);
    return fallback;
  }
  loadIdentity() {
    return this.read<Identity | null>('identity.json', null, isValidIdentity);
  }
  saveIdentity(i: Identity) { writeFileAtomic(`${this.dir}/identity.json`, JSON.stringify(i), 0o600); }
  loadPinned() {
    const loaded = this.read<unknown>('pinned.json', [], Array.isArray);
    return Array.isArray(loaded) ? loaded.filter(isValidPinned) : [];
  }
  savePinned(p: PinnedPeer[]) { writeFileAtomic(`${this.dir}/pinned.json`, JSON.stringify(p)); }
  loadChannels(): Record<string, number> {
    const loaded = this.read<unknown>('channels.json', {});
    if (!loaded || typeof loaded !== 'object') return {};
    return Object.fromEntries(Object.entries(loaded).filter((e): e is [string, number] => Number.isInteger(e[1])));
  }
  saveChannels(c: Record<string, number>) { writeFileAtomic(`${this.dir}/channels.json`, JSON.stringify(c)); }
  loadLayouts(): Record<string, Layout> {
    const loaded = this.read<unknown>('layouts.json', {});
    if (!loaded || typeof loaded !== 'object') return {};
    return Object.fromEntries(Object.entries(loaded as Record<string, Partial<Layout> | null>).map(([id, l]) => [id, {
      screens: parseDisplays(l?.screens),
      offset: Number.isFinite(l?.offset?.x) && Number.isFinite(l?.offset?.y) ? l!.offset! : null,
      at: Number.isFinite(l?.at) ? l!.at! : 0
    }]));
  }
  saveLayouts(l: Record<string, Layout>) { writeFileAtomic(`${this.dir}/layouts.json`, JSON.stringify(l)); }
  loadEnabled() { return this.read<{ enabled?: unknown }>('settings.json', {})?.enabled !== false; }
  saveEnabled(on: boolean) { writeFileAtomic(`${this.dir}/settings.json`, JSON.stringify({ enabled: on })); }
}
