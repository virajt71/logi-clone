/** What every system's ring shortcut and pop-up share. */
export const RING_TITLE = 'logi-clone ring';

const KEY = /^([A-Z0-9]|F([1-9]|1[0-2])|Space|Home|End|PageUp|PageDown|Insert|Delete|Up|Down|Left|Right)$/;

/** "Ctrl + Alt + R" to KDE's "Ctrl+Alt+R"; null when it has no modifier or an unsupported key. */
export function toKdeKey(shortcut: string): string | null {
  const parts = shortcut.split(' + ');
  const key = parts.pop()?.replace(/^Arrow/, '') ?? '';
  const mods = parts.map((m) => (m === 'Super' ? 'Meta' : m));
  if (!KEY.test(key) || !mods.some((m) => m !== 'Shift') || !mods.every((m) => ['Ctrl', 'Alt', 'Shift', 'Meta'].includes(m))) return null;
  return [...mods, key].join('+');
}
