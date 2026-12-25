import { BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { RING_CHANNELS } from '../../shared/ring/bridge';

/** Native pickers for profile packages (spec 3.9). Parsing happens in the renderer. */
export function setUpProfileFiles(win: BrowserWindow): void {
  ipcMain.handle(RING_CHANNELS.exportProfile, async (_e, bytes: unknown, name: unknown) => {
    if (!(bytes instanceof Uint8Array) || typeof name !== 'string') throw new Error('bad export request');
    const { filePath } = await dialog.showSaveDialog(win, {
      title: 'Export selected profile',
      defaultPath: path.basename(name),
      filters: [{ name: 'Profiles', extensions: ['lp5'] }]
    });
    if (filePath) await fs.writeFile(filePath, bytes);
  });

  // Returns null when cancelled. An oversized file comes back cut off just past the limit, which the reader rejects.
  ipcMain.handle(RING_CHANNELS.openProfile, async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      title: 'Select profile file to be imported',
      properties: ['openFile'],
      filters: [{ name: 'Profiles', extensions: ['lp5'] }, { name: 'All files', extensions: ['*'] }]
    });
    if (!filePaths[0]) return null;
    const file = await fs.open(filePaths[0], 'r');
    try {
      const buffer = new Uint8Array(1024 * 1024 + 1);
      const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
      return buffer.slice(0, bytesRead);
    } finally {
      await file.close();
    }
  });
}
