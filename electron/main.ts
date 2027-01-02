import { HEALTH_CHANNELS } from '../shared/health';
import { Health } from './health';
import type { KdeReport } from './platform/linux/kde';
import { app, BrowserWindow, dialog, ipcMain, nativeImage, Notification, powerMonitor, screen, session, shell, systemPreferences } from 'electron';
import { readSpotlight, SPOTLIGHT_ACTION, SPOTLIGHT_CHANNELS } from '../shared/spotlight';
import { Spotlight } from './spotlight/overlay';
import { magnifySupported, spotlightSupported } from './spotlight/support';
import { WaylandSpotlight } from './spotlight/wayland';
import os from 'node:os';
import path from 'node:path';
import { carryOver } from './rename';
import { FLOW_CHANNELS } from '../shared/flow/bridge';
import { MockFlowEngine } from '../shared/flow/mock';
import type { Arrangement, FlowEngine } from '../shared/flow/types';
import { parseChanges } from '../shared/flow/arrange';
import { NetworkFlowEngine, type NetworkEngineOptions } from './flow-engine/network';
import { EdgeTrigger } from './flow-engine/edge';
import { watchPointer } from './flow-engine/pointer';
import { zones } from '../shared/flow/edges';
import { FileStore } from './flow-engine/store';
import { Arranger } from './flow-engine/arranger';
import { monitorSystem } from './flow-engine/monitors';
import { Sharing } from './share/sharing';
import { WaylandClipboard } from './platform/linux/clipboard';
import { WindowsClipboard } from './platform/windows/clipboard';
import { SHARE_CHANNELS } from '../shared/share/bridge';
import type { ShareSettings } from '../shared/share/types';
import { RING_CHANNELS, ringLink } from '../shared/ring/bridge';
import { CONTROLS } from '../shared/catalog/buttons';
import { GLOBAL } from '../shared/catalog/profiles';
import { DesktopShortcut } from './platform/linux/ring-shortcut';
import { setUpProfileFiles } from './ring/files';
import { GlobalShortcut } from './ring/global-shortcut';
import { bundle, listMacApps } from './platform/macos/apps';
import { MacFocusWatcher } from './platform/macos/focus';
import { closePopup, togglePopup } from './ring/popup';
import { appInFront } from './ring/adapt';
import { Notifier } from './notify';
import { NOTIFY_CHANNEL, type NotifyConfig } from '../shared/notify';
import { stepFor, type Desktop } from './ring/run';
import { DEVICE_CHANNELS, type BacklightPatch, type KeyboardOption, type ConnectedDevice, type SavedSettings } from '../shared/devices';
import { disabledIds, helperConfig, mouseDefaults, settingsFor, unavailableActions } from './devices/config';
import { openBluetooth } from './platform/linux/bluetooth';
import { openBluetooth as openMacBluetooth } from './platform/macos/bluetooth';
import { FocusWatcher } from './platform/linux/focus';
import { DeviceHelper, helperPath } from './devices/helper';
import { readSaved, writeSaved } from './devices/saved';
import { WINDOW_CHANNELS, WINDOW_SIZE } from '../shared/window';
import { APPS_CHANNELS } from '../shared/apps';
import { appFromFile, listApps, windowNames } from './platform/linux/apps';
import { programId, programNames, startEntries, startMenuDirs } from './platform/windows/apps';
import { optionsPlusRunning, quitOptionsPlus } from './platform/windows/options-plus';
import type { AppInfo } from '../shared/apps';
import { APP_ICON, APP_NAME, createTray } from './tray';
import { setWords, words } from './words';
import { linuxLayout } from './platform/linux/layout';
import { windowsLayout } from './platform/windows/layout';
import { raiseWindows, unloadRaise } from './platform/linux/raise';
import { devServerUrl, lockNavigation } from './navigation';
import { refreshIcons } from './platform/linux/icon-refresh';
import { HIDDEN, linuxAutostart, turnOnOnce, windowsAutostart, macAutostart, type Autostart } from './autostart';

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';

/** Bundle ids, lower-cased, to the names macOS applications are listed by. */
const macNames = new Map<string, string>();
const rememberMac = (apps: AppInfo[]) => {
  for (const { id, name } of apps) if (id) macNames.set(id.toLowerCase(), name);
  return apps;
};

/** The system's icon for a bundle. `getFileIcon` gives every .app the same one on macOS. */
async function bundleIcon(file: string): Promise<string | undefined> {
  try {
    return (await nativeImage.createThumbnailFromPath(file, { width: 64, height: 64 })).toDataURL();
  } catch {
    return undefined;
  }
}

const withIcons = (apps: AppInfo[]) =>
  Promise.all(apps.map(async (a) => ({ ...a, icon: await bundleIcon(a.path!) })));

const startMenu = () => startEntries((file) => shell.readShortcutLink(file).target);

async function fileIcon(file: string): Promise<string | undefined> {
  try {
    return (await app.getFileIcon(file, { size: 'large' })).toDataURL();
  } catch {
    return undefined;
  }
}

const installedApps = async (): Promise<AppInfo[]> => {
  if (isMac) return withIcons(rememberMac(await listMacApps()));
  return isWindows
    ? Promise.all(startMenu().map(async ({ name, target }) => ({ name, icon: await fileIcon(target) })))
    : listApps();
};

/** A file chosen by hand: a program or a shortcut on Windows. */
async function chosenApp(file: string): Promise<AppInfo> {
  if (isMac) return (await withIcons(rememberMac([await bundle(file)])))[0]!;
  if (!isWindows) return appFromFile(file);
  const target = /\.lnk$/i.test(file) ? shell.readShortcutLink(file).target : file;
  // Named as the Start menu names it, where it does, so that its window is recognised.
  return { name: programNames(startMenu()).get(programId(target)) ?? path.basename(target).replace(/\.exe$/i, ''), icon: await fileIcon(target) };
}

/** FLOW_ENGINE=mock keeps the original four-screen behavior; default is the real network engine. */
async function createEngine(helper: DeviceHelper, report: (message: string) => void, hooks: Pick<NetworkEngineOptions, 'placePointer' | 'onArrival' | 'onExpect' | 'onShareChannel' | 'onCrossed' | 'onProblem'>): Promise<FlowEngine> {
  if (process.env.FLOW_ENGINE === 'mock') return new MockFlowEngine();
  return NetworkFlowEngine.create({
    name: os.hostname(),
    switchHosts: (moves) => helper.switchHosts(moves),
    arranger: new Arranger(monitorSystem()),
    ...hooks,
    store: new FileStore(path.join(app.getPath('userData'), 'flow'), report)
  });
}

function createWindow(engine: FlowEngine): BrowserWindow {
  const win = new BrowserWindow({
    ...WINDOW_SIZE,
    useContentSize: true,
    // No system title bar, so there is no maximize button; the page draws minimize and close (spec section 1).
    frame: false,
    // One fixed size, at the user's request (the spec lets the original be resized from a corner).
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: APP_NAME,
    icon: APP_ICON,
    backgroundColor: '#1A1A1A',
    autoHideMenuBar: true,
    // Started at sign-in, only the tray shows until the app is opened.
    // macOS passes no arguments to a login item, but says that it was one.
    show: !process.argv.includes(HIDDEN) && !(isMac && app.getLoginItemSettings().wasOpenedAtLogin),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.removeMenu();
  // KDE ignores `maximizable`; should the window manager maximize anyway, undo it.
  win.on('maximize', () => win.unmaximize());
  win.webContents.on('unresponsive', () => console.warn('[window] renderer became unresponsive'));
  win.webContents.on('render-process-gone', (_e, details) => console.error(`[window] renderer gone: ${details.reason}`));
  ipcMain.handle(WINDOW_CHANNELS.minimize, () => win.minimize());
  ipcMain.handle(WINDOW_CHANNELS.close, () => win.close());
  ipcMain.handle(WINDOW_CHANNELS.conflict, () => (isWindows ? optionsPlusRunning() : false));

  engine.subscribe((s) => {
    if (!win.isDestroyed()) win.webContents.send(FLOW_CHANNELS.snapshot, s);
  });

  const devUrl = devServerUrl();
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(__dirname, '../../dist/index.html'));
  return win;
}

/** The application in front that has a ring of its own; set once the devices are watching for it. */
let ringApp: () => string = () => '';

/** The ring shortcut and pop-up. The renderer owns the settings and passes them along. Returns how to open it. */
function setUpRing(report: KdeReport): { open: (link?: string) => void; reload: () => void } {
  let size = 'Medium (Default)';
  const toggle = () => togglePopup(size, '', ringApp());
  const shortcut = isWindows || isMac ? new GlobalShortcut(() => { console.info('[ring] shortcut pressed'); toggle(); }) : new DesktopShortcut(app.getPath('userData'), toggle, report);
  ipcMain.handle(RING_CHANNELS.setShortcut, (_e, key: unknown, nextSize: unknown) => {
    if (typeof nextSize === 'string') size = nextSize;
    return shortcut.set(typeof key === 'string' ? key : '');
  });
  ipcMain.handle(RING_CHANNELS.open, () => toggle());
  ipcMain.handle(RING_CHANNELS.close, () => closePopup());
  app.on('will-quit', () => shortcut.dispose());
  return {
    open: (link) => togglePopup(size, link, ringApp()),
    reload: () => shortcut.reload()
  };
}

/** The native helper for Logitech devices. As with the ring, the renderer owns the settings. */
function setUpDevices(openRing: (link?: string) => void, spotlight: Spotlight, health: Health): { helper: DeviceHelper; reloadFocus: () => void } {
  // Each button or key has a ring of its own; which one depends on the application profile in force.
  const helper = new DeviceHelper(helperPath(app.getAppPath()), (source) => {
    console.info(`[ring] asked for by ${source ?? 'an action'}`);
    const device = CONTROLS.some((c) => c.id === source) ? 'mouse' : 'keyboard';
    openRing(source ? ringLink(device, source, front && saved.apps?.[front] ? front : GLOBAL) : undefined);
  });
  let saved: SavedSettings = {};
  const keeping = (message: string) => health.raise({ id: 'device-settings', area: 'settings', message });
  let front: string | null = null;
  let names: Map<string, string> | null = null;
  const apply = () => helper.apply(helperConfig(settingsFor(saved, front)));
  helper.onSpotlight = (down) => (down ? spotlight.press() : spotlight.release());
  // The settings as a whole arrive only once they come to rest; the effect on screen follows each change.
  ipcMain.on(SPOTLIGHT_CHANNELS.supported, (e) => { e.returnValue = spotlightSupported(); });
  ipcMain.on(SPOTLIGHT_CHANNELS.magnify, (e) => { e.returnValue = magnifySupported(); });
  ipcMain.handle(SPOTLIGHT_CHANNELS.source, (e) => spotlight.sourceFor(e.sender));
  ipcMain.on(SPOTLIGHT_CHANNELS.change, (_e, settings: unknown) => spotlight.change(readSpotlight(settings)));
  let lastFocus: string[] = [];
  let ringApps: string[] = [];
  const nameMap = () => (names ??= isWindows ? programNames(startMenu()) : isMac ? macNames : windowNames());
  ringApp = () => appInFront(lastFocus, nameMap(), ringApps) ?? '';
  const onFocus = (ids: string[]) => {
    lastFocus = ids;
    const next = appInFront(ids, nameMap(), Object.keys(saved.apps ?? {}));
    if (next === front) return;
    front = next;
    apply();
  };
  const focus = isMac ? new MacFocusWatcher(onFocus) : new FocusWatcher(app.getPath('userData'), onFocus,
    (message) => (message ? health.raise({ id: 'kde-profiles', area: 'desktop', message }) : health.clear('kde-profiles')));
  // Windows has no KWin to ask: the helper says which program is in front.
  helper.onFocus = onFocus;
  // Windows are only watched while an application has a profile or a ring to switch to.
  const watch = () => {
    if (!Object.keys(saved.apps ?? {}).length) front = null;
    if (!Object.keys(saved.apps ?? {}).length && !ringApps.length) return focus.stop();
    // The names have to be known before the first application in front is looked up.
    if (isMac && !macNames.size) void listMacApps().then(rememberMac).then(() => { focus.stop(); focus.start(); });
    focus.start();
  };
  ipcMain.handle(RING_CHANNELS.follow, (_e, apps: unknown) => {
    ringApps = Array.isArray(apps) ? apps.filter((a): a is string => typeof a === 'string') : [];
    watch();
  });
  const use = (settings: SavedSettings) => {
    saved = settings;
    const assigned = [saved, ...Object.values(saved.apps ?? {})]
      .flatMap((p) => Object.values({ ...p.buttons, ...p.keys }))
      .some((a) => a?.action === SPOTLIGHT_ACTION);
    spotlight.configure(readSpotlight(saved.spotlight), assigned);
    watch();
    apply();
    // A profile just added may be for the program already in front.
    if (lastFocus.length) onFocus(lastFocus);
  };
  ipcMain.handle(DEVICE_CHANNELS.apply, (_e, settings: unknown) => {
    if (!settings || typeof settings !== 'object') return;
    writeSaved(app.getPath('userData'), settings as SavedSettings, keeping);
    use(settings as SavedSettings);
  });
  ipcMain.handle(WINDOW_CHANNELS.quitConflict, async () => {
    if (!isWindows || !(await quitOptionsPlus())) return false;
    // Options+ wrote over the devices, and the helper only writes what changed: a new one writes it all.
    helper.restart();
    return true;
  });
  // Last run's settings, so that the mouse does not wait for the page to load.
  use(readSaved(app.getPath('userData'), keeping));
  app.on('will-quit', () => focus.stop());
  ipcMain.handle(DEVICE_CHANNELS.list, () => helper.devices);
  ipcMain.handle(DEVICE_CHANNELS.unavailable, () => unavailableActions());
  ipcMain.handle(DEVICE_CHANNELS.backlight, (_e, patch: unknown) => {
    // The helper reads each field by its type and ignores a message that does not fit.
    return patch && typeof patch === 'object' ? helper.setBacklight(patch as BacklightPatch) : null;
  });
  ipcMain.handle(DEVICE_CHANNELS.refresh, (_e, hosts: unknown) => helper.refresh(hosts === true));
  ipcMain.handle(DEVICE_CHANNELS.disabledKeys, (_e, names: unknown) =>
    Array.isArray(names) ? helper.setDisabledKeys(disabledIds(names)) : null);
  ipcMain.handle(DEVICE_CHANNELS.keyboardOption, (_e, option: unknown) =>
    // As with the backlight, the helper reads each field by its type.
    option && typeof option === 'object' ? helper.setKeyboardOption(option as KeyboardOption) : null);
  ipcMain.handle(DEVICE_CHANNELS.remove, (_e, id: unknown) =>
    typeof id === 'string' && id ? helper.removeDevice(id) : 'No device was named');
  ipcMain.handle(DEVICE_CHANNELS.resetMouse, (_e, id: unknown) =>
    typeof id === 'string' && id ? helper.resetMouse(id, mouseDefaults()) : 'No mouse was named');
  ipcMain.handle(DEVICE_CHANNELS.receivers, () => helper.receivers);
  ipcMain.handle(DEVICE_CHANNELS.pair, (_e, receiver: unknown) => {
    if (typeof receiver !== 'string') return 'No receiver was named';
    return helper.pair(receiver) ? null : 'The device helper is not running';
  });
  ipcMain.handle(DEVICE_CHANNELS.cancelPairing, () => helper.cancelPairing());
  ipcMain.handle(DEVICE_CHANNELS.bluetooth, () => {
    // Whatever gets connected there should show up promptly.
    helper.rescan();
    if (isMac) return openMacBluetooth((url) => shell.openExternal(url));
    if (!isWindows) return openBluetooth();
    return shell.openExternal('ms-settings:bluetooth').then(() => null, () => 'The Bluetooth settings could not be opened');
  });
  const tell = (channel: string, value: unknown) => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(channel, value);
    }
  };
  helper.onDevices = (devices) => tell(DEVICE_CHANNELS.changed, devices);
  helper.onReceivers = (receivers) => tell(DEVICE_CHANNELS.receiversChanged, receivers);
  helper.onPairing = (pairing) => tell(DEVICE_CHANNELS.pairing, pairing);
  helper.start();
  return { helper, reloadFocus: () => focus.reload() };
}

/** Runs the item picked in the ring, once the ring is out of the way and the previous window has focus again. */
function setUpRingActions(helper: DeviceHelper): void {
  const desktop: Desktop = {
    open: (target) => void shell.openPath(target).then((error) => { if (error) console.warn(`[ring] ${error}`); }),
    showApp: showWindow,
    home: app.getPath('home'),
    documents: app.getPath('documents')
  };
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  app.on('will-quit', () => {
    for (const t of pendingTimers) clearTimeout(t);
    pendingTimers.clear();
  });
  ipcMain.handle(RING_CHANNELS.run, (_e, name: unknown) => {
    const step = typeof name === 'string' ? stepFor(name) : null;
    if (!step || ('keys' in step && !helper.running)) return false;
    closePopup();
    console.info(`[ring] running ${name}`);
    // macOS drops input from an app that has not been allowed, without saying so; this asks for it.
    if ('keys' in step && isMac && !systemPreferences.isTrustedAccessibilityClient(true)) {
      console.warn('[ring] Accessibility is not allowed yet');
      return false;
    }
    // Time for the desktop to hand focus back to the window underneath.
    const t = setTimeout(() => {
      pendingTimers.delete(t);
      if ('keys' in step) {
        if (helper.running) void helper.run(step.keys);
      } else {
        step.own(desktop);
      }
    }, 250);
    pendingTimers.add(t);
    return true;
  });
}

/** Only an installed copy is started at sign-in; one run from the source folder is not. */
function installedAutostart(): Autostart | null {
  // The portable program unpacks itself somewhere new each time, so it is the file that was run that is named.
  if (isWindows) return app.isPackaged ? windowsAutostart(app, process.env.PORTABLE_EXECUTABLE_FILE ?? process.execPath) : null;
  if (isMac) return app.isPackaged ? macAutostart(app) : null;
  // The Arch package runs on the system's Electron, which does not call itself packaged.
  return process.platform === 'linux' && app.getAppPath().startsWith('/usr/')
    ? linuxAutostart(app.getPath('appData'), '/usr/bin/tactile')
    : null;
}

function setUpAutostart(): void {
  const autostart = installedAutostart();
  const enabled = () => autostart?.enabled() ?? null;
  try {
    // macOS: off until asked for, as a login item is shown to the person as something the app added.
    if (autostart && !isMac) turnOnOnce(autostart, path.join(app.getPath('userData'), 'autostart.chosen'));
  } catch (err) {
    console.warn(`[app] could not set up starting at sign-in: ${(err as Error).message}`);
  }
  ipcMain.handle(WINDOW_CHANNELS.autostart, enabled);
  ipcMain.handle(WINDOW_CHANNELS.setAutostart, (_e, on: unknown) => {
    autostart?.set(on === true);
    return enabled();
  });
}

let mainWindow: BrowserWindow | null = null;
let quitting = false;

/** Brings back the one window, whether it is hidden, minimized or behind others. */
function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // A hidden window comes up in front by being shown. One already on the desktop has to be raised.
  const onDesktop = mainWindow.isVisible();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (isMac) app.focus({ steal: true });
  else if (onDesktop) {
    if (isWindows) mainWindow.moveTop();
    else raiseWindows(app.getPath('userData'));
  }
}

/** Puts the pointer at a point given in the coordinates the screens are reported in. */
function placePointer(helper: DeviceHelper, at: { x: number; y: number }): Promise<string | null> {
  if (isWindows) {
    const physical = screen.dipToScreenPoint(at);
    return helper.placePointer(physical.x, physical.y);
  }
  const all = screen.getAllDisplays().map((d) => d.bounds);
  const left = Math.min(...all.map((r) => r.x));
  const top = Math.min(...all.map((r) => r.y));
  const width = Math.max(...all.map((r) => r.x + r.width)) - left;
  const height = Math.max(...all.map((r) => r.y + r.height)) - top;
  // The middle of the pixel, so that rounding does not land in its neighbour.
  return helper.placePointer((at.x - left + 0.5) / width, (at.y - top + 0.5) / height);
}

/** Watches the shared edges of the computers that are connected and placed. Returns how to reload and stop. */
function setUpEdges(engine: FlowEngine, trigger: EdgeTrigger, report: KdeReport): { reload: () => void; dispose: () => void } {
  const watch = watchPointer(app.getPath('userData'), () => screen.getCursorScreenPoint(), trigger, process.env, report);
  if (!watch) console.warn('[flow] this desktop does not say where the pointer is; use Send mouse');
  let last = '';
  engine.subscribe((s) => {
    const found = zones(s.screens, !s.enabled ? [] : s.peers.flatMap((p) =>
      p.connected && p.host !== null && p.offset && p.screens ? [{ peerId: p.id, screens: p.screens, offset: p.offset }] : []));
    const next = JSON.stringify(found);
    if (next === last) return;
    last = next;
    trigger.setZones(found);
    watch?.setZones(found);
  });
  return { reload: () => watch?.reload(), dispose: () => { trigger.dispose(); watch?.dispose(); } };
}

/** What is copied, shared with paired computers. It does nothing until the window says what is wanted. */
function setUpSharing(health: Health): Sharing {
  const missing = (message: string) => health.raise({ id: 'clipboard', area: 'share', message });
  const sharing = new Sharing({
    clipboard: isWindows ? new WindowsClipboard(missing) : new WaylandClipboard(missing),
    dir: path.join(app.getPath('userData'), 'shared'),
    onSnapshot: (s) => BrowserWindow.getAllWindows().forEach((w) => { if (!w.isDestroyed()) w.webContents.send(SHARE_CHANNELS.snapshot, s); })
  });
  sharing.start();
  ipcMain.handle(SHARE_CHANNELS.apply, (_e, settings: unknown) => {
    const s = settings as Partial<ShareSettings> | null;
    if (!s || typeof s !== 'object') return;
    return sharing.apply({
      on: s.on === true, text: s.text === true, images: s.images === true, files: s.files === true,
      pausedUntil: Number.isFinite(s.pausedUntil) ? s.pausedUntil! : 0
    });
  });
  ipcMain.handle(SHARE_CHANNELS.getSnapshot, () => sharing.getSnapshot());
  ipcMain.handle(SHARE_CHANNELS.cancel, (_e, id: unknown) => { if (typeof id === 'string') sharing.cancel(id); });
  ipcMain.handle(SHARE_CHANNELS.take, () => sharing.take());
  app.on('will-quit', () => sharing.dispose());
  return sharing;
}

async function start(helper: DeviceHelper, spotlight: Spotlight, health: Health, onResume: () => void): Promise<void> {
  spotlight.ready();
  app.on('before-quit', () => spotlight.close());
  setUpRingActions(helper);
  // Each calls the other, so the trigger is given the engine once there is one.
  let network: NetworkFlowEngine | null = null;
  const trigger = new EdgeTrigger(async (peerId, to) => {
    // Pointing at something near an edge is not asking to cross it.
    if (spotlight.active) return;
    const started = Date.now();
    const error = await network?.handoff(peerId, to);
    if (error) console.warn(`[flow] not crossed: ${error}`);
    else console.info(`[flow] crossed to the other computer in ${Date.now() - started} ms`);
  });
  const sharing = setUpSharing(health);
  const damaged = (message: string) => health.raise({ id: `flow-file:${message}`, area: 'settings', message });
  const engine = await createEngine(helper, damaged, {
    placePointer: (at) => placePointer(helper, at),
    onArrival: () => { console.info('[flow] the pointer is arriving here'); trigger.arrived(); },
    onExpect: () => helper.rescan(),
    onShareChannel: (peer, ws) => sharing.attach(peer, ws),
    onCrossed: (peerId) => sharing.crossed(peerId),
    onProblem: (message) => (message ? health.raise({ id: 'flow-port', area: 'flow', message }) : health.clear('flow-port'))
  });
  if (engine instanceof NetworkFlowEngine) network = engine;
  const edges = setUpEdges(engine, trigger, (message) =>
    (message ? health.raise({ id: 'kde-edges', area: 'desktop', message }) : health.clear('kde-edges')));
  // A keyboard is passed on even when it looks away: idle, it may only be asleep.
  const devicesHere = (devices: ConnectedDevice[]) => engine.setDevices(devices.flatMap((d) =>
    d.host && d.id ? [{
      id: d.id, name: d.name, kind: d.kind, online: d.online, host: d.host.current,
      channelNames: d.keyboard?.hosts?.map((h) => (h.paired ? h.name : null))
    }] : []));
  const report = helper.onDevices;
  // The window says which notices are wanted, and in what words.
  const notifier = new Notifier((body) => {
    if (Notification.isSupported()) new Notification({ title: APP_NAME, body, icon: APP_ICON, silent: true }).show();
  });
  ipcMain.handle(NOTIFY_CHANNEL, (_e, config: unknown) => {
    const c = config as NotifyConfig | null;
    if (c && typeof c === 'object' && c.text && typeof c.text === 'object') notifier.apply(c);
  });
  app.on('will-quit', () => notifier.dispose());
  helper.onDevices = (devices) => { report(devices); devicesHere(devices); notifier.update(devices); };
  devicesHere(helper.devices);
  notifier.update(helper.devices);
  // Monitors may be announced one at a time after start-up, so each change is passed on.
  const monitors = () => engine.setScreens(screen.getAllDisplays().map((d) => ({ ...d.bounds, label: d.label })));
  screen.on('display-added', monitors);
  screen.on('display-removed', monitors);
  screen.on('display-metrics-changed', monitors);
  monitors();
  engine.start();
  ipcMain.handle(FLOW_CHANNELS.setLayout, (_e, peerId: unknown, at: unknown) => {
    if (typeof peerId === 'string' && at && typeof at === 'object') engine.setLayout(peerId, at as { x: number; y: number });
  });
  ipcMain.handle(FLOW_CHANNELS.arrange, (_e, plan: unknown) => {
    const p = plan as Arrangement | null;
    if (!p || typeof p.changes !== 'object' || typeof p.offsets !== 'object') return 'That arrangement cannot be read.';
    const changes = Object.fromEntries(Object.entries(p.changes).map(([owner, list]) => [owner, parseChanges(list)]));
    return engine.arrange({ changes, offsets: p.offsets });
  });
  ipcMain.handle(FLOW_CHANNELS.keep, () => engine.keepArrangement());
  ipcMain.handle(FLOW_CHANNELS.revert, () => engine.revertArrangement());
  ipcMain.handle(FLOW_CHANNELS.setEnabled, (_e, on: unknown) => engine.setEnabled(on === true));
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
  ipcMain.handle(HEALTH_CHANNELS.list, () => health.list());
  health.subscribe((problems) => {
    for (const w of BrowserWindow.getAllWindows()) {
      if (!w.isDestroyed() && !w.webContents.isDestroyed()) w.webContents.send(HEALTH_CHANNELS.changed, problems);
    }
  });
  const win = createWindow(engine);
  mainWindow = win;
  // Closing only hides the window. The app carries on until Exit in the tray, or the session ends.
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    closePopup();
    win.hide();
  });
  // Asks once; the home screen says so for as long as it is not allowed.
  if (isMac) systemPreferences.isTrustedAccessibilityClient(true);
  setUpAutostart();
  // Before the tray appears, so that it is drawn with this version's icon.
  if (process.platform === 'linux') {
    const icons = ['icon.svg', 'icon-symbolic.svg'].map((name) => path.join(app.getAppPath(), 'assets', name));
    refreshIcons(icons, path.join(app.getPath('userData'), 'icons.seen'));
  }
  const tray = createTray(helperPath(app.getAppPath()), showWindow, () => app.quit());
  ipcMain.handle(WINDOW_CHANNELS.words, (_e, value: unknown) => { if (setWords(value)) tray.relabel(); });
  ipcMain.handle(WINDOW_CHANNELS.systemLayout, () => (isWindows ? windowsLayout() : linuxLayout()));

  // Re-sync devices, KWin scripts, and journal watchers after suspend/resume.
  powerMonitor.on('resume', () => {
    onResume();
    edges.reload();
    network?.resume();
    if (helper.running) helper.refresh(false);
  });

  // Every way of quitting ends here. Wait for the device helper to give the mouse back before leaving.
  app.once('will-quit', (e) => {
    e.preventDefault();
    edges.dispose();
    engine.dispose();
    unloadRaise();
    void Promise.allSettled([tray.remove(), helper.dispose()]).then(() => app.exit());
  });
  setUpProfileFiles(win);
  ipcMain.handle(APPS_CHANNELS.list, () => installedApps());
  ipcMain.handle(APPS_CHANNELS.pick, async () => {
    const { filePaths } = await dialog.showOpenDialog(win, {
      title: words().addApp,
      properties: ['openFile'],
      defaultPath: isWindows ? startMenuDirs().at(-1) : isMac ? '/Applications' : '/usr/share/applications',
      filters: isWindows ? [{ name: words().programs, extensions: ['exe', 'lnk'] }]
        : isMac ? [{ name: words().programs, extensions: ['app'] }] : [{ name: words().allFiles, extensions: ['*'] }]
    });
    if (!filePaths[0]) return null;
    try {
      return await chosenApp(filePaths[0]);
    } catch (e) {
      console.warn(`[apps] could not read selected application: ${(e as Error).message}`);
      return null;
    }
  });
  ipcMain.handle(APPS_CHANNELS.pickPath, async (_e, kind: unknown) => {
    const { filePaths } = await dialog.showOpenDialog(win, { properties: [kind === 'folder' ? 'openDirectory' : 'openFile'] });
    return filePaths[0] ?? null;
  });
  win.on('closed', closePopup);
}

// One instance per user: a later launch only hands over to the first and ends. Electron takes the
// lock atomically, so two launches at the same moment cannot both get it.
// Before anything reads the settings folder, the single-instance lock included.
try {
  carryOver(app.getPath('appData'), app.getPath('userData'));
} catch (err) {
  console.error('[app] could not bring over the settings saved under the old name:', err);
}

if (!app.requestSingleInstanceLock()) {
  app.exit();
} else {
  app.on('web-contents-created', (_e, contents) => lockNavigation(contents));
  app.on('child-process-gone', (_e, details) => console.error(`[app] child process gone (${details.type}): ${details.reason}`));
  const health = new Health();
  const failed = () => health.raise({ id: 'app-error', area: 'desktop', message: 'Something went wrong inside the app. Restart it if a feature has stopped working.' });
  process.on('uncaughtException', (err) => { console.error('[app] uncaught exception:', err); failed(); });
  process.on('unhandledRejection', (reason) => { console.error('[app] unhandled rejection:', reason); failed(); });
  // Windows shows notices only for an app that has named itself.
  if (isWindows) app.setAppUserModelId('local.tactile.app');
  // Starting it again opens the window, unless that was the start at sign-in.
  app.on('second-instance', (_e, argv) => {
    if (!argv.includes(HIDDEN)) showWindow();
  });
  app.on('before-quit', () => { quitting = true; });
  // macOS: clicking the Dock icon of a running app brings its hidden window back.
  app.on('activate', showWindow);
  // Not waiting for Electron to be ready: the devices need no window, and are set up while it starts.
  const kde = (id: string): KdeReport => (message) => (message ? health.raise({ id, area: 'desktop', message }) : health.clear(id));
  const ring = setUpRing(kde('kde-ring'));
  const helperFile = helperPath(app.getAppPath());
  const spotlight = new Spotlight(process.platform === 'linux' && spotlightSupported() && helperFile
    ? new WaylandSpotlight(helperFile, app.getPath('userData'), kde('kde-spotlight'))
    : null);
  const { helper, reloadFocus } = setUpDevices(ring.open, spotlight, health);
  helper.onProblem = (id, problem) => (problem ? health.raise(problem) : health.clear(id));
  const onResume = () => {
    ring.reload();
    reloadFocus();
  };
  void app.whenReady().then(() => {
    // The pages are the app's own and need no camera, location or the like: only putting text on the clipboard,
    // and, for the magnifier's overlay while it shows, reading the screen.
    const allowed = (contents: Electron.WebContents | null, permission: string) =>
      permission === 'clipboard-sanitized-write' || (permission === 'media' && spotlight.mayCapture(contents));
    session.defaultSession.setPermissionRequestHandler((contents, permission, answer) => answer(allowed(contents, permission)));
    session.defaultSession.setPermissionCheckHandler((contents, permission) => allowed(contents, permission));
    return start(helper, spotlight, health, onResume);
  }).catch((err) => {
    console.error('[app] failed to start:', err);
    void helper.dispose().finally(() => app.exit(1));
  });
}
