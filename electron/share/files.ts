/**
 * Files and folders as they cross: names relative to what was copied, with "/" between them. What arrives is
 * from another computer, so nothing about it is taken on trust.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface Entry {
  path: string;
  size: number;
  dir: boolean;
}

export const MAX_ENTRIES = 100_000;
const MAX_PATH = 1000;
const DAY = 86_400_000;

/** Lists what is to be sent; links are passed over, so that nothing outside what was copied goes along. */
export async function listFiles(paths: string[]): Promise<{ entries: Entry[]; sources: string[] }> {
  const entries: Entry[] = [];
  const sources: string[] = [];
  const taken = new Set<string>();

  async function add(source: string, name: string): Promise<void> {
    const found = await fs.promises.lstat(source);
    if (found.isSymbolicLink() || !(found.isFile() || found.isDirectory())) return;
    if (entries.length >= MAX_ENTRIES) throw new Error('too many files');
    entries.push({ path: name, size: found.isFile() ? found.size : 0, dir: found.isDirectory() });
    sources.push(source);
    if (!found.isDirectory()) return;
    for (const child of (await fs.promises.readdir(source)).sort()) await add(path.join(source, child), `${name}/${child}`);
  }

  for (const source of paths) {
    const base = path.basename(source);
    const { name: stem, ext } = path.parse(base);
    let name = base;
    // Two copied from different folders may share a name.
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} (${n})${ext}`;
    taken.add(name.toLowerCase());
    await add(source, name);
  }
  return { entries, sources };
}

/** Names no file may have on one system or another. */
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[<>:"\\|?*\x00-\x1f]/;

const badName = (name: string) =>
  !name || name === '.' || name === '..' || name.length > 255 || FORBIDDEN.test(name) || RESERVED.test(name) || /[. ]$/.test(name);

/** Why this list cannot be written here as it is, or null. Every system's rules apply, so it travels anywhere. */
export function refusal(entries: unknown): string | null {
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_ENTRIES) return 'too many files';
  const seen = new Map<string, boolean>();
  for (const e of entries as Partial<Entry>[]) {
    if (typeof e?.path !== 'string' || e.path.length > MAX_PATH || typeof e.dir !== 'boolean' ||
        !Number.isSafeInteger(e.size) || e.size! < 0 || (e.dir && e.size !== 0)) return 'unreadable list';
    const parts = e.path.split('/');
    const bad = parts.find(badName);
    if (bad !== undefined) return `the name “${bad.slice(0, 60)}” cannot be used`;
    const key = e.path.toLowerCase();
    if (seen.has(key)) return `two files are both named “${parts.at(-1)!.slice(0, 60)}”`;
    // What holds it must be a folder already listed, never a file.
    if (parts.length > 1 && seen.get(parts.slice(0, -1).join('/').toLowerCase()) !== true) return 'unreadable list';
    seen.set(key, e.dir);
  }
  return null;
}

export async function roomFor(dir: string, bytes: number): Promise<boolean> {
  const { bavail, bsize } = await fs.promises.statfs(dir);
  // Leave a little, so that a transfer never fills the disk to the last byte.
  return bytes < bavail * bsize - 100 * 1024 * 1024;
}

/** Removes what arrived more than a day ago, and whatever was left half done. */
export async function clearOld(dir: string, now = Date.now()): Promise<void> {
  for (const name of await fs.promises.readdir(dir).catch(() => [] as string[])) {
    const full = path.join(dir, name);
    const found = await fs.promises.stat(full).catch(() => null);
    if (found && (now - found.mtimeMs > DAY || name.endsWith('.part'))) await fs.promises.rm(full, { recursive: true, force: true });
  }
}
