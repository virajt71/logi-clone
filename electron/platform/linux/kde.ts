/** What the ring shortcut, the application profiles and window raising need to talk to KDE. */
import { execFile, execFileSync } from 'node:child_process';

/** Something a KDE feature needs has failed (a message), or works again (null). */
export type KdeReport = (message: string | null) => void;

export const KWIN_UNREACHABLE = 'KWin is not answering, so the KDE features are paused.';

export const isKde = (env: Record<string, string | undefined> = process.env, platform: string = process.platform) =>
  platform === 'linux' && (env.XDG_CURRENT_DESKTOP ?? '').split(':').includes('KDE');

export const qdbus = (...args: string[]) => execFileSync('qdbus6', args, { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** Non-blocking D-Bus call so a busy or restarting KWin cannot freeze Electron's main thread. */
export function qdbusAsync(...args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('qdbus6', args, { encoding: 'utf8', timeout: 3000 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(stdout.trim());
    });
  });
}
