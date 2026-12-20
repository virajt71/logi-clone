import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { FLOW_CHANNELS } from '../shared/flow/bridge';
import { MockFlowEngine } from '../shared/flow/mock';
import type { FlowEngine } from '../shared/flow/types';

// Swap for the TwinDesk-protocol engine once it exists (see spec 3.11.1).
const engine: FlowEngine = new MockFlowEngine();

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1194,
    height: 678,
    minWidth: 944,
    minHeight: 540,
    backgroundColor: '#1A1A1A',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  engine.subscribe((s) => {
    if (!win.isDestroyed()) win.webContents.send(FLOW_CHANNELS.snapshot, s);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(__dirname, '../../dist/index.html'));
}

ipcMain.handle(FLOW_CHANNELS.getSnapshot, () => engine.getSnapshot());
ipcMain.handle(FLOW_CHANNELS.start, () => engine.startDiscovery());
ipcMain.handle(FLOW_CHANNELS.cancel, () => engine.cancelDiscovery());
ipcMain.handle(FLOW_CHANNELS.pair, (_e, peerId: string, code: string) => engine.pair(peerId, code));

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  engine.dispose();
  app.quit();
});
