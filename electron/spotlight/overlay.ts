/** The see-through windows, one over each display, that draw the effect. Clicks go through them. */
import { BrowserWindow, powerMonitor, screen } from 'electron';
import path from 'node:path';
import {
  effectsOf, SPOTLIGHT_CHANNELS, SPOTLIGHT_DEFAULTS, type SpotlightEffect, type SpotlightFrame, type SpotlightSettings
} from '../../shared/spotlight';
import { devServerUrl } from '../navigation';
import { SpotlightState } from './state';

const EVERY_MS = 16;
/** A release that never arrives must not leave the screen dark. */
const LONGEST_MS = 5 * 60_000;

interface Overlay { win: BrowserWindow; bounds: Electron.Rectangle; frame: SpotlightFrame | null }

export class Spotlight {
  private settings: SpotlightSettings = SPOTLIGHT_DEFAULTS;
  private readonly state = new SpotlightState();
  private overlays: Overlay[] = [];
  private shown: SpotlightEffect | null = null;
  private moving: NodeJS.Timeout | undefined;
  private longest: NodeJS.Timeout | undefined;
  private wanted = false;
  private watching = false;

  get active(): boolean {
    return this.shown !== null;
  }

  /** `wanted` when some button has the action: the windows are then made ahead of time. */
  configure(settings: SpotlightSettings, wanted: boolean): void {
    this.settings = settings;
    this.wanted = wanted;
    this.ready();
  }

  /** Call once Electron is ready. */
  ready(): void {
    // Only Windows lets the app cover a display and follow the pointer itself; see the plan for Linux.
    if (process.platform !== 'win32' || !this.isReady()) return;
    if (!this.watching) {
      this.watching = true;
      const rebuild = () => { this.close(); this.ready(); };
      screen.on('display-added', rebuild);
      screen.on('display-removed', rebuild);
      screen.on('display-metrics-changed', rebuild);
      powerMonitor.on('lock-screen', () => this.release());
      powerMonitor.on('suspend', () => this.release());
    }
    if (!this.wanted) this.close();
    else if (!this.overlays.length) this.overlays = screen.getAllDisplays().map((d) => this.create(d.bounds));
  }

  press(): void {
    if (!this.overlays.length || this.shown) return;
    const effects = effectsOf(this.settings);
    this.shown = effects[this.state.press(Date.now(), screen.getCursorScreenPoint(), effects.length)]!;
    this.draw();
    for (const { win } of this.overlays) {
      win.showInactive();
      win.moveTop();
    }
    this.moving = setInterval(() => this.draw(), EVERY_MS);
    this.longest = setTimeout(() => this.release(), LONGEST_MS);
  }

  release(): void {
    if (!this.shown) return;
    this.state.release(Date.now(), screen.getCursorScreenPoint());
    this.shown = null;
    clearInterval(this.moving);
    clearTimeout(this.longest);
    for (const overlay of this.overlays) {
      this.send(overlay, null);
      overlay.win.hide();
    }
  }

  close(): void {
    this.release();
    for (const { win } of this.overlays) if (!win.isDestroyed()) win.destroy();
    this.overlays = [];
  }

  private isReady(): boolean {
    try {
      // The display list may only be asked for once Electron is ready.
      return screen.getAllDisplays().length > 0;
    } catch {
      return false;
    }
  }

  private draw(): void {
    const effect = this.shown;
    if (!effect) return;
    const cursor = screen.getCursorScreenPoint();
    for (const overlay of this.overlays) {
      const { x, y, width, height } = overlay.bounds;
      const inside = cursor.x >= x && cursor.x < x + width && cursor.y >= y && cursor.y < y + height;
      const pointer = inside ? { x: cursor.x - x, y: cursor.y - y } : null;
      const last = overlay.frame;
      if (last && last.effect === effect && last.pointer?.x === pointer?.x && last.pointer?.y === pointer?.y) continue;
      this.send(overlay, { effect, settings: this.settings, pointer });
    }
  }

  private send(overlay: Overlay, frame: SpotlightFrame | null): void {
    overlay.frame = frame;
    if (!overlay.win.isDestroyed()) overlay.win.webContents.send(SPOTLIGHT_CHANNELS.show, frame);
  }

  private create(bounds: Electron.Rectangle): Overlay {
    const win = new BrowserWindow({
      ...bounds, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true,
      hasShadow: false, enableLargerThanScreen: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true,
        backgroundThrottling: false
      }
    });
    win.setIgnoreMouseEvents(true);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setBounds(bounds);
    const overlay: Overlay = { win, bounds, frame: null };
    // A press may come before the page has loaded.
    win.webContents.on('did-finish-load', () => { if (overlay.frame) this.send(overlay, overlay.frame); });
    win.webContents.on('render-process-gone', () => this.close());
    const devUrl = devServerUrl();
    if (devUrl) void win.loadURL(`${devUrl}#spotlight`);
    else void win.loadFile(path.join(__dirname, '../../../dist/index.html'), { hash: 'spotlight' });
    return overlay;
  }
}
