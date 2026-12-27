import { BrowserWindow } from 'electron';
import path from 'node:path';
import { RING_SCALE, RING_WINDOW } from '../../shared/ring/bridge';
import { devServerUrl } from '../navigation';
import { RING_TITLE } from './kwin';

let popup: BrowserWindow | null = null;
let showing = '';

export function closePopup(): void {
  if (popup && !popup.isDestroyed()) popup.destroy();
  popup = null;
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
  const side = Math.round(RING_WINDOW * (RING_SCALE[size] ?? 1));
  const win = new BrowserWindow({
    width: side, height: side, title: RING_TITLE, show: false,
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
