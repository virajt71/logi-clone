/** The tray icon that keeps the app reachable while its window is closed. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Menu, Tray, nativeImage } from 'electron';
import { stopChild } from './devices/helper';

export const APP_NAME = 'Logi Clone';

const SIZE = 32;

/** A plain mouse outline, drawn here so that there is no image file to ship. White on a dark edge reads on any panel. */
function icon() {
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  // Distance from the edge of an upright capsule in the middle of the square; negative inside.
  const capsule = (x: number, y: number) => Math.hypot(x - 16, y - Math.min(Math.max(y, 12), 20)) - 9;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = capsule(x + 0.5, y + 0.5);
      if (d > 1.5) continue;
      const wheel = Math.abs(x + 0.5 - 16) < 1.5 && y >= 7 && y < 15;
      const shade = d > -0.5 || wheel ? 40 : 255;
      pixels.set([shade, shade, shade, 255], (y * SIZE + x) * 4);
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
}

/** Electron's own tray, for when the helper cannot show one. Its menu opens on right click only under KDE. */
function electronTray(onOpen: () => void, onExit: () => void): Tray {
  const tray = new Tray(icon());
  tray.setToolTip(APP_NAME);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Open ${APP_NAME}`, click: onOpen },
    { label: 'Exit', click: onExit }
  ]));
  return tray;
}

/** Shows the tray icon. Returns how to remove it. */
export function createTray(helper: string | null, onOpen: () => void, onExit: () => void): () => Promise<void> {
  let child: ChildProcessWithoutNullStreams | null = null;
  let fallback: Tray | null = null;
  let removed = false;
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
  } else {
    useFallback();
  }

  return () => {
    removed = true;
    fallback?.destroy();
    fallback = null;
    return stopChild(child);
  };
}
