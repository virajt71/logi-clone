/** Which application is in front. `lsappinfo` says so without any permission; no window titles are read. */
import { execFile } from 'node:child_process';

const EVERY = 500;

const lsappinfo = (args: string[]) => new Promise<string>((resolve) =>
  execFile('/usr/bin/lsappinfo', args, { timeout: 3000 }, (error, out) => resolve(error ? '' : out.trim())));

export const parseBundleId = (line: string): string | null => /"CFBundleIdentifier"="([^"]+)"/.exec(line)?.[1] ?? null;

export async function frontBundleId(): Promise<string | null> {
  const front = await lsappinfo(['front']);
  return front ? parseBundleId(await lsappinfo(['info', '-only', 'bundleID', front])) : null;
}

export class MacFocusWatcher {
  private timer: NodeJS.Timeout | undefined;
  private last: string | null = null;

  constructor(private readonly onFocus: (ids: string[]) => void, private readonly front = frontBundleId) {}

  start(): void {
    if (this.timer) return;
    let asking = false;
    this.timer = setInterval(() => {
      if (asking) return;
      asking = true;
      void this.front().then((id) => {
        asking = false;
        if (!this.timer || !id || id === this.last) return;
        this.last = id;
        this.onFocus([id]);
      });
    }, EVERY);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.last = null;
  }

  reload(): void {}
}
