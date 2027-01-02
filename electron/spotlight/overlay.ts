/** The see-through windows, one over each display, that draw the effect. Clicks go through them. */
import { BrowserWindow, desktopCapturer, powerMonitor, screen } from 'electron';
import path from 'node:path';
import {
  SPOTLIGHT_CHANNELS, SPOTLIGHT_DEFAULTS, type SpotlightFrame, type SpotlightSettings
} from '../../shared/spotlight';
import { devServerUrl } from '../navigation';
import type { WaylandSpotlight } from './wayland';

const EVERY_MS = 16;
/** A release that never arrives must not leave the screen dark. */
const LONGEST_MS = 5 * 60_000;

interface Overlay { win: BrowserWindow; bounds: Electron.Rectangle; frame: SpotlightFrame | null }

export class Spotlight {
  private settings: SpotlightSettings = SPOTLIGHT_DEFAULTS;
  private overlays: Overlay[] = [];
  private shown = false;
  private moving: NodeJS.Timeout | undefined;
  private longest: NodeJS.Timeout | undefined;
  private wanted = false;
  private watching = false;

  /** `wayland` draws in place of the windows here, where they cannot. */
  constructor(private readonly wayland: WaylandSpotlight | null = null) {}

  get active(): boolean {
    return this.shown;
  }

  /** Whether this page may read the screen: an overlay of ours, while the magnifier is being shown. */
  mayCapture(contents: Electron.WebContents | null): boolean {
    return this.shown && this.settings.effect === 'magnify' && this.overlays.some((o) => !o.win.isDestroyed() && o.win.webContents === contents);
  }

  /** The screen the overlay asking covers, or null when it may not read it. */
  async sourceFor(contents: Electron.WebContents): Promise<string | null> {
    const overlay = this.mayCapture(contents) ? this.overlays.find((o) => o.win.webContents === contents) : undefined;
    if (!overlay) return null;
    const display = String(screen.getDisplayMatching(overlay.bounds).id);
    const screens = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    return screens.find((s) => s.display_id === display)?.id ?? null;
  }

  /** `wanted` when some button has the action: the windows are then made ahead of time. */
  configure(settings: SpotlightSettings, wanted: boolean): void {
    this.change(settings);
    this.wanted = wanted;
    this.ready();
  }

  /** Takes effect at once, on what is being shown too. */
  change(settings: SpotlightSettings): void {
    this.settings = settings;
    this.wayland?.change(settings);
    this.draw();
  }

  /** Call once Electron is ready. */
  ready(): void {
    // Windows and macOS let the app cover a display and follow the pointer itself.
    if ((process.platform !== 'win32' && process.platform !== 'darwin' && !this.wayland) || !this.isReady()) return;
    if (!this.watching) {
      this.watching = true;
      const rebuild = () => { this.close(); this.ready(); };
      // The helper follows the monitors by itself.
      if (!this.wayland) {
        screen.on('display-added', rebuild);
        screen.on('display-removed', rebuild);
        screen.on('display-metrics-changed', rebuild);
      }
      powerMonitor.on('lock-screen', () => this.release());
      powerMonitor.on('suspend', () => this.release());
    }
    if (!this.wanted) this.close();
    else if (this.wayland) this.wayland.prepare();
    else if (!this.overlays.length) this.overlays = screen.getAllDisplays().map((d) => this.create(d.bounds));
  }

  press(): void {
    if (this.shown) return;
    if (this.wayland) {
      if (!this.wanted) return;
      this.shown = true;
      this.wayland.show(this.settings);
      this.longest = setTimeout(() => this.release(), LONGEST_MS);
      return;
    }
    if (!this.overlays.length) return;
    this.shown = true;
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
    this.shown = false;
    clearInterval(this.moving);
    clearTimeout(this.longest);
    this.wayland?.hide();
    for (const overlay of this.overlays) {
      this.send(overlay, null);
      overlay.win.hide();
    }
  }

  close(): void {
    this.release();
    this.wayland?.close();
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
    if (!this.shown || this.wayland) return;
    const { effect } = this.settings;
    const cursor = screen.getCursorScreenPoint();
    for (const overlay of this.overlays) {
      const { x, y, width, height } = overlay.bounds;
      const inside = cursor.x >= x && cursor.x < x + width && cursor.y >= y && cursor.y < y + height;
      const pointer = inside ? { x: cursor.x - x, y: cursor.y - y } : null;
      const last = overlay.frame;
      if (last && last.settings === this.settings && last.pointer?.x === pointer?.x && last.pointer?.y === pointer?.y) continue;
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
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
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
