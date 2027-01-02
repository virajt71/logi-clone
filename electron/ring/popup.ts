import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import { RING_SCALE, RING_WINDOW } from '../../shared/ring/bridge';
import { devServerUrl } from '../navigation';
import { RING_TITLE } from './shortcut';
import { centredOn } from './place';

let popup: BrowserWindow | null = null;
let showing = '';

export function closePopup(): void {
  if (popup && !popup.isDestroyed()) popup.destroy();
  popup = null;
}

const isMac = process.platform === 'darwin';

/** On Linux the KWin script places the window; Windows and macOS let the app do it. */
function atCursor(width: number, height: number): { x: number; y: number } | Record<string, never> {
  if (process.platform !== 'win32' && !isMac) return {};
  const cursor = screen.getCursorScreenPoint();
  return centredOn(cursor, screen.getDisplayNearestPoint(cursor).workArea, width, height);
}

/**
 * A second trigger closes the ring (docs/reference/popup-ring.spec.json "retrigger"); another control's opens its own instead.
 * Without a link it is the general ring.
 */
export function togglePopup(size: string, link = '', application = ''): void {
  if (popup) {
    closePopup();
    if (link === showing) return;
  }
  showing = link;
  const scale = RING_SCALE[size] ?? 1;
  const width = Math.round(RING_WINDOW.width * scale);
  const height = Math.round(RING_WINDOW.height * scale);
  const win = new BrowserWindow({
    ...atCursor(width, height),
    width, height, title: RING_TITLE, show: false,
    frame: false, transparent: true, resizable: false, alwaysOnTop: true, skipTaskbar: true,
    // A panel takes keys without bringing the app forward, so the program underneath stays the one in front.
    ...(isMac ? { type: 'panel' as const, hasShadow: false } : {}),
    webPreferences: { preload: path.join(__dirname, '../preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  popup = win;
  if (isMac) {
    // Above full-screen applications and on every Space; without the skip the Dock icon comes and goes.
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  // KWin finds the window by this title, so the page must not replace it.
  win.on('page-title-updated', (e) => e.preventDefault());
  let readyAt = 0;
  win.once('ready-to-show', () => {
    readyAt = Date.now();
    win.show();
    console.info(`[ring] shown at ${win.getPosition().join(',')}`);
    // Opened from a mouse button, the app is in the background and has to ask to come forward.
    if (process.platform === 'win32' || isMac) win.focus();
  });
  // Brief grace window prevents Wayland focus flicker during placement from dismissing the ring immediately.
  win.on('blur', () => {
    if (readyAt && Date.now() - readyAt < 150) return;
    closePopup();
  });
  win.webContents.on('render-process-gone', closePopup);
  win.webContents.on('did-fail-load', closePopup);
  win.on('closed', () => { if (popup === win) popup = null; });

  const devUrl = devServerUrl();
  if (devUrl) void win.loadURL(`${devUrl}?link=${encodeURIComponent(link)}&app=${encodeURIComponent(application)}#ring`);
  else void win.loadFile(path.join(__dirname, '../../../dist/index.html'), { hash: 'ring', query: { link, app: application } });
}
