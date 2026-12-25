import { BrowserWindow } from 'electron';
import path from 'node:path';
import { RING_SCALE, RING_WINDOW } from '../../shared/ring/bridge';
import { RING_TITLE } from './kwin';

let popup: BrowserWindow | null = null;

export function closePopup(): void {
  if (popup && !popup.isDestroyed()) popup.destroy();
  popup = null;
}

/** A second trigger closes the ring (popup-ring.spec.json "retrigger"). */
export function togglePopup(size: string): void {
  if (popup) return closePopup();
  const side = Math.round(RING_WINDOW * (RING_SCALE[size] ?? 1));
  const win = new BrowserWindow({
    width: side, height: side, title: RING_TITLE, show: false,
    frame: false, transparent: true, resizable: false, alwaysOnTop: true, skipTaskbar: true,
    webPreferences: { preload: path.join(__dirname, '../preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  popup = win;
  // KWin finds the window by this title, so the page must not replace it.
  win.on('page-title-updated', (e) => e.preventDefault());
  win.once('ready-to-show', () => win.show());
  win.on('blur', closePopup); // outside click
  win.on('closed', () => { if (popup === win) popup = null; });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void win.loadURL(`${devUrl}#ring`);
  else void win.loadFile(path.join(__dirname, '../../../dist/index.html'), { hash: 'ring' });
}
