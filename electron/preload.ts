import { contextBridge, ipcRenderer } from 'electron';
import type { FlowBridge } from '../shared/flow/bridge';
import type { FlowSnapshot } from '../shared/flow/types';
import type { RingBridge } from '../shared/ring/bridge';
import type { WindowBridge } from '../shared/window';
import type { AppsBridge } from '../shared/apps';
import type { DeviceBridge } from '../shared/devices';
import type { NotifyBridge } from '../shared/notify';
import type { HealthBridge } from '../shared/health';
import type { ShareBridge } from '../shared/share/bridge';
import type { ShareSnapshot } from '../shared/share/types';
import type { SpotlightBridge, SpotlightFrame } from '../shared/spotlight';

// Sandboxed preload cannot require local files, so channel names are inlined (keep in sync with shared/flow/bridge.ts).
const CH = {
  getSnapshot: 'flow:get-snapshot',
  start: 'flow:start',
  cancel: 'flow:cancel',
  connect: 'flow:connect',
  confirmPairing: 'flow:confirm-pairing',
  forget: 'flow:forget',
  setEnabled: 'flow:set-enabled',
  setLayout: 'flow:set-layout',
  arrange: 'flow:arrange',
  keep: 'flow:keep-arrangement',
  revert: 'flow:revert-arrangement',
  snapshot: 'flow:snapshot',
  ringShortcut: 'ring:set-shortcut',
  ringOpen: 'ring:open',
  ringClose: 'ring:close',
  ringRun: 'ring:run',
  ringFollow: 'ring:follow',
  ringExport: 'ring:export-profile',
  ringImport: 'ring:open-profile',
  minimize: 'window:minimize',
  close: 'window:close',
  conflict: 'window:conflict',
  quitConflict: 'window:quit-conflict',
  autostart: 'window:autostart',
  setAutostart: 'window:set-autostart',
  words: 'window:words',
  systemLayout: 'window:system-layout',
  appsList: 'apps:list',
  appsPick: 'apps:pick',
  appsPickPath: 'apps:pick-path',
  deviceApply: 'device:apply',
  deviceList: 'device:list',
  deviceBacklight: 'device:backlight',
  deviceRefresh: 'device:refresh',
  deviceDisabledKeys: 'device:disabled-keys',
  deviceKeyboardOption: 'device:keyboard-option',
  deviceRemove: 'device:remove',
  deviceResetMouse: 'device:reset-mouse',
  deviceUnavailable: 'device:unavailable',
  deviceReceivers: 'device:receivers',
  deviceReceiversChanged: 'device:receivers-changed',
  devicePair: 'device:pair',
  deviceCancelPairing: 'device:pair-cancel',
  devicePairing: 'device:pairing',
  deviceBluetooth: 'device:bluetooth',
  deviceChanged: 'device:changed',
  notifyApply: 'notify:apply',
  shareApply: 'share:apply',
  shareGet: 'share:get-snapshot',
  shareCancel: 'share:cancel',
  shareTake: 'share:take',
  shareSnapshot: 'share:snapshot',
  spotlightShow: 'spotlight:show',
  spotlightChange: 'spotlight:change',
  spotlightSupported: 'spotlight:supported',
  spotlightMagnify: 'spotlight:magnify',
  spotlightSource: 'spotlight:source',
  healthList: 'health:list',
  healthChanged: 'health:changed'
} as const;

const bridge: FlowBridge = {
  getSnapshot: () => ipcRenderer.invoke(CH.getSnapshot),
  startDiscovery: () => ipcRenderer.invoke(CH.start),
  cancelDiscovery: () => ipcRenderer.invoke(CH.cancel),
  connect: (peerId) => ipcRenderer.invoke(CH.connect, peerId),
  confirmPairing: (accept) => ipcRenderer.invoke(CH.confirmPairing, accept),
  forget: (peerId) => ipcRenderer.invoke(CH.forget, peerId),
  setEnabled: (on) => ipcRenderer.invoke(CH.setEnabled, on),
  setLayout: (peerId, at) => ipcRenderer.invoke(CH.setLayout, peerId, at),
  arrange: (plan) => ipcRenderer.invoke(CH.arrange, plan),
  keepArrangement: () => ipcRenderer.invoke(CH.keep),
  revertArrangement: () => ipcRenderer.invoke(CH.revert),
  onSnapshot: (listener) => {
    const handler = (_e: unknown, s: FlowSnapshot) => listener(s);
    ipcRenderer.on(CH.snapshot, handler);
    return () => ipcRenderer.removeListener(CH.snapshot, handler);
  }
};

contextBridge.exposeInMainWorld('flowBridge', bridge);

const ring: RingBridge = {
  setShortcut: (shortcut, size) => ipcRenderer.invoke(CH.ringShortcut, shortcut, size),
  open: () => ipcRenderer.invoke(CH.ringOpen),
  follow: (apps) => ipcRenderer.invoke(CH.ringFollow, apps),
  close: () => ipcRenderer.invoke(CH.ringClose),
  run: (action) => ipcRenderer.invoke(CH.ringRun, action),
  exportProfile: (bytes, fileName) => ipcRenderer.invoke(CH.ringExport, bytes, fileName),
  openProfile: () => ipcRenderer.invoke(CH.ringImport)
};

contextBridge.exposeInMainWorld('ringBridge', ring);

const windowBridge: WindowBridge = {
  minimize: () => ipcRenderer.invoke(CH.minimize),
  close: () => ipcRenderer.invoke(CH.close),
  conflict: () => ipcRenderer.invoke(CH.conflict),
  quitConflict: () => ipcRenderer.invoke(CH.quitConflict),
  autostart: () => ipcRenderer.invoke(CH.autostart),
  setAutostart: (on) => ipcRenderer.invoke(CH.setAutostart, on),
  setWords: (words) => ipcRenderer.invoke(CH.words, words),
  systemLayout: () => ipcRenderer.invoke(CH.systemLayout)
};

contextBridge.exposeInMainWorld('windowBridge', windowBridge);

const apps: AppsBridge = {
  list: () => ipcRenderer.invoke(CH.appsList),
  pick: () => ipcRenderer.invoke(CH.appsPick),
  pickPath: (kind) => ipcRenderer.invoke(CH.appsPickPath, kind)
};

contextBridge.exposeInMainWorld('appsBridge', apps);

function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_e: unknown, value: T) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const device: DeviceBridge = {
  unavailableActions: () => ipcRenderer.invoke(CH.deviceUnavailable),
  apply: (settings) => ipcRenderer.invoke(CH.deviceApply, settings),
  list: () => ipcRenderer.invoke(CH.deviceList),
  setBacklight: (patch) => ipcRenderer.invoke(CH.deviceBacklight, patch),
  setDisabledKeys: (names) => ipcRenderer.invoke(CH.deviceDisabledKeys, names),
  setKeyboardOption: (option) => ipcRenderer.invoke(CH.deviceKeyboardOption, option),
  refresh: (hosts) => ipcRenderer.invoke(CH.deviceRefresh, hosts),
  remove: (id) => ipcRenderer.invoke(CH.deviceRemove, id),
  resetMouse: (id) => ipcRenderer.invoke(CH.deviceResetMouse, id),
  receivers: () => ipcRenderer.invoke(CH.deviceReceivers),
  onReceivers: (listener) => subscribe(CH.deviceReceiversChanged, listener),
  pair: (receiver) => ipcRenderer.invoke(CH.devicePair, receiver),
  cancelPairing: () => ipcRenderer.invoke(CH.deviceCancelPairing),
  onPairing: (listener) => subscribe(CH.devicePairing, listener),
  openBluetooth: () => ipcRenderer.invoke(CH.deviceBluetooth),
  onChange: (listener) => {
    const handler = (_e: unknown, devices: Parameters<typeof listener>[0]) => listener(devices);
    ipcRenderer.on(CH.deviceChanged, handler);
    return () => ipcRenderer.removeListener(CH.deviceChanged, handler);
  }
};

contextBridge.exposeInMainWorld('deviceBridge', device);

const notify: NotifyBridge = { apply: (config) => ipcRenderer.invoke(CH.notifyApply, config) };

contextBridge.exposeInMainWorld('notifyBridge', notify);

const share: ShareBridge = {
  apply: (settings) => ipcRenderer.invoke(CH.shareApply, settings),
  getSnapshot: () => ipcRenderer.invoke(CH.shareGet),
  cancel: (id) => ipcRenderer.invoke(CH.shareCancel, id),
  take: () => ipcRenderer.invoke(CH.shareTake),
  onSnapshot: (listener) => {
    const handler = (_e: unknown, s: ShareSnapshot) => listener(s);
    ipcRenderer.on(CH.shareSnapshot, handler);
    return () => ipcRenderer.removeListener(CH.shareSnapshot, handler);
  }
};

contextBridge.exposeInMainWorld('shareBridge', share);

const spotlight: SpotlightBridge = {
  supported: () => ipcRenderer.sendSync(CH.spotlightSupported) === true,
  magnifies: () => ipcRenderer.sendSync(CH.spotlightMagnify) === true,
  source: () => ipcRenderer.invoke(CH.spotlightSource),
  change: (settings) => ipcRenderer.send(CH.spotlightChange, settings),
  onShow: (listener) => subscribe<SpotlightFrame | null>(CH.spotlightShow, listener)
};

contextBridge.exposeInMainWorld('spotlightBridge', spotlight);

const health: HealthBridge = {
  list: () => ipcRenderer.invoke(CH.healthList),
  onChange: (listener) => subscribe(CH.healthChanged, listener)
};

contextBridge.exposeInMainWorld('healthBridge', health);
