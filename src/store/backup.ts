/**
 * Everything the window has saved, as one file. Flow's pairing is not part of it: it holds keys that belong to
 * one computer. What the keyboard stores itself (F keys, system layout) is not either.
 */
export const BACKED_UP = [
  'buttons', 'keys', 'point-scroll', 'actions-ring', 'smart-actions', 'backlight', 'device-settings', 'app-settings',
  'language', 'custom-apps', 'keyboard-layout', 'appearance'
] as const;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type Backup = Partial<Record<(typeof BACKED_UP)[number], string>>;

export function writeBackup(from: Store, when: Date): string {
  const stores = Object.fromEntries(BACKED_UP.flatMap((name) => {
    const saved = from.getItem(name);
    return saved === null ? [] : [[name, saved]];
  }));
  return JSON.stringify({ app: 'logi-clone', version: 1, saved: when.toISOString(), stores }, null, 2);
}

/** The stores in a backup file; throws when the file is something else. Nothing unknown is taken over. */
export function readBackup(text: string): Backup {
  const file = JSON.parse(text) as { app?: unknown; version?: unknown; stores?: Record<string, unknown> };
  if (file?.app !== 'logi-clone' || file.version !== 1 || !file.stores || typeof file.stores !== 'object') throw new Error('not a backup');
  const found: Backup = {};
  for (const name of BACKED_UP) {
    const saved = file.stores[name];
    if (typeof saved !== 'string') continue;
    const value = JSON.parse(saved) as { state?: unknown };
    if (!value || typeof value.state !== 'object' || value.state === null) throw new Error('not a backup');
    found[name] = saved;
  }
  if (!Object.keys(found).length) throw new Error('not a backup');
  return found;
}

/** Puts the file's settings in place of the present ones. The window is reloaded after, so that all of it reads them. */
export function restoreBackup(backup: Backup, to: Store): void {
  for (const name of BACKED_UP) {
    const saved = backup[name];
    if (saved === undefined) to.removeItem(name);
    else to.setItem(name, saved);
  }
}
