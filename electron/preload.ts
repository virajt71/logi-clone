import { contextBridge, ipcRenderer } from 'electron';
import type { FlowBridge } from '../shared/flow/bridge';
import type { FlowSnapshot } from '../shared/flow/types';

// Sandboxed preload cannot require local files, so channel names are inlined (keep in sync with shared/flow/bridge.ts).
const CH = {
  getSnapshot: 'flow:get-snapshot',
  start: 'flow:start',
  cancel: 'flow:cancel',
  pair: 'flow:pair',
  snapshot: 'flow:snapshot'
} as const;

const bridge: FlowBridge = {
  getSnapshot: () => ipcRenderer.invoke(CH.getSnapshot),
  startDiscovery: () => ipcRenderer.invoke(CH.start),
  cancelDiscovery: () => ipcRenderer.invoke(CH.cancel),
  pair: (peerId, code) => ipcRenderer.invoke(CH.pair, peerId, code),
  onSnapshot: (listener) => {
    const handler = (_e: unknown, s: FlowSnapshot) => listener(s);
    ipcRenderer.on(CH.snapshot, handler);
    return () => ipcRenderer.removeListener(CH.snapshot, handler);
  }
};

contextBridge.exposeInMainWorld('flowBridge', bridge);
