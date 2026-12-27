/**
 * Brings a window that is already on the desktop to the front. Under Wayland an application may not
 * do that itself, and is not even told that it was minimized, so on KDE we ask KWin.
 */
import path from 'node:path';
import { writeFileAtomic } from './atomic';
import { isKde, qdbus, qdbusAsync } from './kde';
import { RING_TITLE } from './ring/kwin';

const SCRIPT_NAME = 'logi-clone-raise';

export function raiseScript(pid: number): string {
  return `for (const w of workspace.windowList()) {
  if (w.pid === ${pid} && w.normalWindow && w.caption !== ${JSON.stringify(RING_TITLE)}) {
    w.minimized = false;
    workspace.activeWindow = w;
  }
}
`;
}

/** The script stays loaded until the next call or quitting: unloading at once could stop it running. */
export function unloadRaise(): void {
  if (!isKde()) return;
  try {
    qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
  } catch { /* KWin or qdbus6 not available */ }
}

export function raiseWindows(dir: string): void {
  if (!isKde()) return;
  void (async () => {
    try {
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
    } catch { /* KWin or qdbus6 not available */ }
    try {
      const file = path.join(dir, 'raise-kwin.js');
      writeFileAtomic(file, raiseScript(process.pid));
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, SCRIPT_NAME);
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
    } catch {
      console.warn('[window] KWin is not reachable; the window may stay behind others');
    }
  })();
}
