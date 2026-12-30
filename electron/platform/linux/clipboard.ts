/**
 * The Wayland clipboard through wl-clipboard, which may watch it without a window in front. Tried on KDE
 * Plasma 6. Pictures need a watcher of their own: the plain one is not told of a picture alone.
 */
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Clip, Clipboard } from '../../share/clipboard';
import { MAX_CLIP } from '../../share/transfer';
import { supervise } from '../../supervise';

const paste = (args: string[]) => new Promise<Buffer | null>((resolve) =>
  execFile('wl-paste', args, { encoding: 'buffer', maxBuffer: MAX_CLIP, timeout: 15_000 }, (error, out) => resolve(error ? null : out)));

/** What a copy holds, from the types it offers. */
export async function readCopy(types: string[], read: (type: string) => Promise<Buffer | null>): Promise<Clip | null | undefined> {
  // A password manager's copy is never read.
  if (types.includes('x-kde-passwordManagerHint')) return null;
  // The clipboard history putting back what it had, not something the person copied.
  if (types.includes('application/x-kde-onlyReplaceEmpty')) return undefined;
  if (types.includes('text/uri-list')) {
    const uris = (await read('text/uri-list'))?.toString('utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')) ?? [];
    if (uris.length && uris.every((u) => u.startsWith('file://'))) return { kind: 'files', paths: uris.map((u) => fileURLToPath(u)) };
  }
  const text = ['text/plain;charset=utf-8', 'text/plain', 'UTF8_STRING'].find((t) => types.includes(t));
  // "Copy image" in a browser offers the picture and its markup, but no plain text.
  if (types.includes('image/png') && !text) {
    const png = await read('image/png');
    return png?.length ? { kind: 'image', png } : undefined;
  }
  if (!text) return undefined;
  const found = await read(text);
  return found?.length ? { kind: 'text', text: found.toString('utf8') } : undefined;
}

/** wl-copy stays behind to hand out what it was given, so only its start is waited for. */
function copy(type: string, data: Buffer | string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('wl-copy', ['--type', type], { stdio: ['pipe', 'ignore', 'ignore'] });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('the clipboard did not take it'))));
    child.stdin.on('error', () => {});
    child.stdin.end(data);
  });
}

export class WaylandClipboard implements Clipboard {
  constructor(private readonly onMissing: (what: string) => void = () => {}) {}

  async problem(): Promise<string | null> {
    if (process.env.XDG_SESSION_TYPE !== 'wayland') return 'Sharing needs a Wayland session.';
    return new Promise((resolve) => execFile('wl-paste', ['--version'], (error) => resolve(error ? 'Install wl-clipboard to share what you copy.' : null)));
  }

  watch(onCopy: (clip: Clip | null) => void): () => void {
    let stopped = false;
    let due: ReturnType<typeof setTimeout> | undefined;
    let secret = false;
    // The first notices are of what was there already.
    let since = Date.now() + 700;
    const changed = (state: string) => {
      if (Date.now() < since || state === 'nil' || state === 'clear') return;
      secret ||= state === 'sensitive';
      clearTimeout(due);
      // Both watchers may speak of one copy.
      due = setTimeout(() => {
        const wasSecret = secret;
        secret = false;
        void (async () => {
          const types = (await paste(['--list-types']))?.toString('utf8').split('\n').filter(Boolean);
          if (!types || stopped) return;
          const clip = wasSecret ? null : await readCopy(types, (type) => paste(['--no-newline', '--type', type]));
          if (clip !== undefined && !stopped) onCopy(clip);
        })();
      }, 150);
    };
    const script = ['sh', '-c', 'cat >/dev/null; echo "${CLIPBOARD_STATE:-data}"'];
    const watchers = [[], ['--type', 'image/png']].map((extra) => supervise(() => {
      since = Date.now() + 700;
      const child = spawn('wl-paste', [...extra, '--watch', ...script], { stdio: ['ignore', 'pipe', 'ignore'] });
      child.stdout!.on('data', (chunk) => String(chunk).split('\n').filter(Boolean).forEach(changed));
      return child;
    }, { onMissing: () => this.onMissing('Install wl-clipboard to share what you copy.') }));
    return () => {
      stopped = true;
      clearTimeout(due);
      watchers.forEach((w) => w.stop());
    };
  }

  write(clip: Clip): Promise<void> {
    if (clip.kind === 'text') return copy('text/plain;charset=utf-8', clip.text);
    if (clip.kind === 'image') return copy('image/png', clip.png);
    return copy('text/uri-list', clip.paths.map((p) => pathToFileURL(p).href).join('\r\n') + '\r\n');
  }
}
