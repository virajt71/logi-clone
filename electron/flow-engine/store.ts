import fs from 'node:fs';
import type { Identity } from './identity';

export interface PinnedPeer {
  id: string;
  name: string;
  fp: string;
}

/** Persistence for our identity and pinned peers. Tests use MemoryStore. */
export interface FlowStore {
  loadIdentity(): Identity | null;
  saveIdentity(identity: Identity): void;
  loadPinned(): PinnedPeer[];
  savePinned(peers: PinnedPeer[]): void;
}

export class MemoryStore implements FlowStore {
  private identity: Identity | null = null;
  private pinned: PinnedPeer[] = [];
  loadIdentity() { return this.identity; }
  saveIdentity(i: Identity) { this.identity = i; }
  loadPinned() { return this.pinned; }
  savePinned(p: PinnedPeer[]) { this.pinned = p; }
}

/** JSON file store. The identity file holds a private key, so it is written owner-only (best effort on Windows). */
export class FileStore implements FlowStore {
  constructor(private readonly dir: string) {
    fs.mkdirSync(dir, { recursive: true });
  }
  private read<T>(file: string, fallback: T): T {
    try { return JSON.parse(fs.readFileSync(`${this.dir}/${file}`, 'utf8')) as T; } catch { return fallback; }
  }
  loadIdentity() { return this.read<Identity | null>('identity.json', null); }
  saveIdentity(i: Identity) { fs.writeFileSync(`${this.dir}/identity.json`, JSON.stringify(i), { mode: 0o600 }); }
  loadPinned() { return this.read<PinnedPeer[]>('pinned.json', []); }
  savePinned(p: PinnedPeer[]) { fs.writeFileSync(`${this.dir}/pinned.json`, JSON.stringify(p)); }
}
