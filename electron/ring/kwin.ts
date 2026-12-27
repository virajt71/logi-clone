/** Pure parts of the KDE integration: the key name and the KWin script. */
export const RING_TITLE = 'logi-clone ring';
export const SCRIPT_NAME = 'logi-clone-ring';

const KEY = /^([A-Z0-9]|F([1-9]|1[0-2])|Space|Home|End|PageUp|PageDown|Insert|Delete|Up|Down|Left|Right)$/;

/** "Ctrl + Alt + R" to KDE's "Ctrl+Alt+R"; null when it has no modifier or an unsupported key. */
export function toKdeKey(shortcut: string): string | null {
  const parts = shortcut.split(' + ');
  const key = parts.pop()?.replace(/^Arrow/, '') ?? '';
  const mods = parts.map((m) => (m === 'Super' ? 'Meta' : m));
  if (!KEY.test(key) || !mods.some((m) => m !== 'Shift') || !mods.every((m) => ['Ctrl', 'Alt', 'Shift', 'Meta'].includes(m))) return null;
  return [...mods, key].join('+');
}

/**
 * Runs inside KWin: owns the shortcut and puts our ring window at the cursor as it appears, because on
 * Wayland an application can neither see the cursor nor place its own window (and Electron's global
 * shortcuts never fire). `key` must come from toKdeKey; `tag` is what the app watches the journal for.
 */
export function kwinScript(key: string | null, pid: number, tag: string): string {
  const shortcut = key
    ? `registerShortcut(${JSON.stringify(SCRIPT_NAME)}, 'Open the Actions Ring', ${JSON.stringify(key)}, () => print(${JSON.stringify(tag)}));\n`
    : '';
  return `${shortcut}workspace.windowAdded.connect((w) => {
  if (w.pid !== ${pid} || w.caption !== ${JSON.stringify(RING_TITLE)}) return;
  const c = workspace.cursorPos;
  const screenObj = workspace.screenAt(c);
  if (!screenObj) return;
  const screen = screenObj.geometry;
  const width = w.frameGeometry.width, height = w.frameGeometry.height;
  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
  w.frameGeometry = {
    x: clamp(c.x - width / 2, screen.x, screen.x + screen.width - width),
    y: clamp(c.y - height / 2, screen.y, screen.y + screen.height - height),
    width: width, height: height
  };
  w.keepAbove = true;
  w.skipTaskbar = true;
  w.skipSwitcher = true;
  workspace.activeWindow = w;
});
`;
}
