/** The ring shortcut on Windows and macOS, where Electron's own global shortcuts work. */
import { globalShortcut } from 'electron';
import type { ShortcutStatus } from '../../shared/ring/bridge';
import { toKdeKey } from './shortcut';

/** "Super + Shift + ArrowUp" as saved, to Electron's "Super+Shift+Up"; null when it cannot be used. */
export function toAccelerator(shortcut: string): string | null {
  // The same keys are allowed as on Linux.
  return toKdeKey(shortcut)?.replace('Meta+', 'Super+') ?? null;
}

export class GlobalShortcut {
  private registered: string | null = null;

  constructor(private readonly onTrigger: () => void) {}

  set(shortcut: string): Promise<ShortcutStatus> {
    this.clear();
    if (!shortcut) return Promise.resolve('none');
    const key = toAccelerator(shortcut);
    if (!key) return Promise.resolve('invalid');
    // Refused when another program, or the system itself, has these keys.
    if (!globalShortcut.register(key, this.onTrigger)) return Promise.resolve('taken');
    this.registered = key;
    return Promise.resolve('active');
  }

  /** The registration survives sleep. */
  reload(): void {}

  dispose(): void {
    this.clear();
  }

  private clear(): void {
    if (this.registered) globalShortcut.unregister(this.registered);
    this.registered = null;
  }
}
