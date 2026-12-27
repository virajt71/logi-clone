/** What the ring shortcut, the application profiles and window raising need to talk to KDE. */
import { execFileSync } from 'node:child_process';

export const isKde = () => process.platform === 'linux' && (process.env.XDG_CURRENT_DESKTOP ?? '').split(':').includes('KDE');

export const qdbus = (...args: string[]) => execFileSync('qdbus6', args, { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
