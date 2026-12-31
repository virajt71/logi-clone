import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import { RING_SCALE, RING_WINDOW } from '../../shared/ring/bridge';
import { devServerUrl } from '../navigation';
import { RING_TITLE } from './shortcut';

let popup: BrowserWindow | null = null;
let showing = '';

export function closePopup(): void {
  if (popup && !popup.isDestroyed()) popup.destroy();
  popup = null;
}

/** On Linux the KWin script places the window; Windows lets the app do it. */
function atCursor(width: number, height: number): { x: number; y: number } | Record<string, never> {
  if (process.platform !== 'win32') return {};
  const cursor = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(cursor).workArea;
  const clamp = (v: number, min: number, max: number) => Math.round(Math.min(Math.max(v, min), max));
  return {
    x: clamp(cursor.x - width / 2, area.x, area.x + area.width - width),
    y: clamp(cursor.y - height / 2, area.y, area.y + area.height - height)
  };
}

/**
 * A second trigger closes the ring (docs/reference/popup-ring.spec.json "retrigger"); another control's opens its own instead.
 * Without a link it is the general ring.
 */
export function togglePopup(size: string, link = ''): void {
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
    webPreferences: { preload: path.join(__dirname, '../preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  popup = win;
  // KWin finds the window by this title, so the page must not replace it.
  win.on('page-title-updated', (e) => e.preventDefault());
  let readyAt = 0;
  win.once('ready-to-show', () => {
    readyAt = Date.now();
    win.show();
    // Opened from a mouse button, the app is in the background and has to ask to come forward.
    if (process.platform === 'win32') win.focus();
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
  if (devUrl) void win.loadURL(`${devUrl}?link=${encodeURIComponent(link)}#ring`);
  else void win.loadFile(path.join(__dirname, '../../../dist/index.html'), { hash: 'ring', query: { link } });
}
