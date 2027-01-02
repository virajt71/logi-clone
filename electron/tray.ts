/** The tray icon that keeps the app reachable while its window is closed. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Menu, Tray, nativeImage } from 'electron';
import { stopChild } from './devices/helper';
import { words } from './words';

export const APP_NAME = 'Tactile';

/** The app's icon, drawn by scripts/make-icons.py. Windows takes the .ico, which holds a sharp image for every size. */
export const APP_ICON = path.join(__dirname, '../../assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

/** What is shown in the tray. */
export function trayImage(platform = process.platform) {
  if (platform === 'win32') return APP_ICON;
  // The menu bar wants one colour on nothing, which macOS tints to suit it; Electron knows it by its name.
  if (platform === 'darwin') return nativeImage.createFromPath(path.join(__dirname, '../../assets/trayTemplate.png'));
  // Elsewhere the PNG is 512 px, too large for a panel.
  return nativeImage.createFromPath(APP_ICON).resize({ width: 32, height: 32 });
}

const openLabel = () => words().open.replace('{name}', APP_NAME);

function setMenu(tray: Tray, onOpen: () => void, onExit: () => void): void {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: openLabel(), click: onOpen },
    { label: words().exit, click: onExit }
  ]));
}

/** Electron's own tray, for when the helper cannot show one. Its menu opens on right click only under KDE. */
function electronTray(onOpen: () => void, onExit: () => void): Tray {
  const tray = new Tray(trayImage());
  tray.setToolTip(APP_NAME);
  setMenu(tray, onOpen, onExit);
  // Either click opens the menu, as on Linux.
  if (process.platform === 'win32') tray.on('click', () => tray.popUpContextMenu());
  return tray;
}

/** Shows the tray icon. Returns how to relabel its menu once the words change, and how to remove it. */
export function createTray(helper: string | null, onOpen: () => void, onExit: () => void): { relabel: () => void; remove: () => Promise<void> } {
  let child: ChildProcessWithoutNullStreams | null = null;
  let fallback: Tray | null = null;
  let removed = false;
  const tellHelper = () => child?.stdin.write(`${JSON.stringify({ type: 'labels', open: openLabel(), exit: words().exit })}\n`);
  const useFallback = () => {
    child = null;
    if (!removed) fallback ??= electronTray(onOpen, onExit);
  };

  if (helper && process.platform === 'linux') {
    child = spawn(helper, ['--tray', APP_NAME], { stdio: 'pipe' });
    createInterface({ input: child.stdout }).on('line', (line) => {
      try {
        const msg = JSON.parse(line) as { type?: unknown };
        if (msg?.type === 'open') onOpen();
        else if (msg?.type === 'exit') onExit();
      } catch { /* ignore malformed tray line */ }
    });
    child.stderr.on('data', (data) => process.stderr.write(`[tray] ${data}`));
    child.stdin.on('error', () => {});
    // It only ends by itself when it could not put the icon up, or crashed.
    child.on('error', useFallback);
    child.on('exit', useFallback);
    tellHelper();
  } else {
    useFallback();
  }

  return {
    relabel: () => {
      if (fallback) setMenu(fallback, onOpen, onExit);
      else tellHelper();
    },
    remove: () => {
      removed = true;
      fallback?.destroy();
      fallback = null;
      return stopChild(child);
    }
  };
}
