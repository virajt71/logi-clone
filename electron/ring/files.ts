import { BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { RING_CHANNELS } from '../../shared/ring/bridge';
import { writeFileAtomic } from '../atomic';
import { words } from '../words';

const MAX_EXPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_BYTES = 1024 * 1024;

/** Native pickers for profile packages (spec 3.9). Parsing happens in the renderer. */
export function setUpProfileFiles(win: BrowserWindow): void {
  ipcMain.handle(RING_CHANNELS.exportProfile, async (_e, bytes: unknown, name: unknown) => {
    if (!(bytes instanceof Uint8Array) || typeof name !== 'string' || bytes.byteLength > MAX_EXPORT_BYTES) {
      throw new Error('bad export request');
    }
    const { filePath } = await dialog.showSaveDialog(win, {
      title: words().exportProfile,
      defaultPath: path.basename(name),
      filters: [{ name: words().profiles, extensions: ['lp5'] }]
    });
    if (filePath) writeFileAtomic(filePath, bytes);
  });

  // Returns null when cancelled. An oversized file comes back cut off just past the limit, which the reader rejects.
  ipcMain.handle(RING_CHANNELS.openProfile, async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      title: words().importProfile,
      properties: ['openFile'],
      filters: [{ name: words().profiles, extensions: ['lp5'] }, { name: words().allFiles, extensions: ['*'] }]
    });
    if (!filePaths[0]) return null;
    const stats = await fs.stat(filePaths[0]);
    if (!stats.isFile()) return null;
    const file = await fs.open(filePaths[0], 'r');
    try {
      const buffer = new Uint8Array(MAX_IMPORT_BYTES + 1);
      const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
      return buffer.slice(0, bytesRead);
    } finally {
      await file.close();
    }
  });
}
