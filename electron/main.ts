import { app, BrowserWindow, ipcMain } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { FLOW_CHANNELS } from '../shared/flow/bridge';
import { MockFlowEngine } from '../shared/flow/mock';
import type { FlowEngine } from '../shared/flow/types';
import { NetworkFlowEngine } from './flow-engine/network';
import { FileStore } from './flow-engine/store';

/** FLOW_ENGINE=mock keeps the original four-screen behavior; default is the real network engine. */
async function createEngine(): Promise<FlowEngine> {
  if (process.env.FLOW_ENGINE === 'mock') return new MockFlowEngine();
  return NetworkFlowEngine.create({
    name: os.hostname(),
    store: new FileStore(path.join(app.getPath('userData'), 'flow'))
  });
}

function createWindow(engine: FlowEngine): void {
  const win = new BrowserWindow({
    width: 1194,
    height: 678,
    minWidth: 944,
    minHeight: 540,
    backgroundColor: '#1A1A1A',
    autoHideMenuBar: true,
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

app.whenReady().then(async () => {
  const engine = await createEngine();
  ipcMain.handle(FLOW_CHANNELS.getSnapshot, () => engine.getSnapshot());
  ipcMain.handle(FLOW_CHANNELS.start, () => engine.startDiscovery());
  ipcMain.handle(FLOW_CHANNELS.cancel, () => engine.cancelDiscovery());
  ipcMain.handle(FLOW_CHANNELS.connect, (_e, peerId: unknown) => {
    if (typeof peerId !== 'string') throw new Error('bad peer id');
    return engine.connect(peerId);
  });
  ipcMain.handle(FLOW_CHANNELS.confirmPairing, (_e, accept: unknown) => engine.confirmPairing(accept === true));
  ipcMain.handle(FLOW_CHANNELS.forget, (_e, peerId: unknown) => {
    if (typeof peerId === 'string') engine.forget(peerId);
  });
  app.on('window-all-closed', () => {
    engine.dispose();
    app.quit();
  });
  createWindow(engine);
});
