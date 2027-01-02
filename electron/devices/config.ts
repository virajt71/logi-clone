/** Turns saved settings into the helper's configuration. Anything left out is not touched on the device. */
import type { SavedAssignment, SavedProfile, SavedSettings } from '../../shared/devices';
import { CONTROLS, GESTURE_ACTIONS, PRESETS } from '../../shared/catalog/buttons';
import { DISABLEABLE_KEYS, KEYS } from '../../shared/catalog/keyboard';
import { MAC_UNAVAILABLE, OPENERS } from '../../shared/catalog/mac';
import { spotlightSupported } from '../spotlight/support';
import { SPOTLIGHT_ACTION } from '../../shared/spotlight';

type Binding = { action: string } | { gestures: { left: string; right: string; up: string; down: string; click: string } };

export interface HelperConfig {
  mouse: {
    dpi?: number;
    smartShift?: { mode: 1 | 2; threshold: number };
    invertScroll?: boolean;
    invertThumb?: boolean;
    buttons?: Record<string, Binding>;
    thumbwheel?: { right: string; left: string };
    /** How the main wheel scrolls, where that is not how the mouse does it by itself. */
    scroll?: { speed: number; acceleration: boolean; smooth: boolean };
    /** From 0 to 100, for scrolling sideways and for how little a turn does the wheel's action. */
    thumbSpeed?: number;
  };
  keyboard: { keys?: Record<string, string>; disabled?: string[] };
}

/** App action names to helper action ids. Names missing here have no Linux equivalent yet. */
const ACTIONS: Record<string, string> = {
  'Advanced click': 'mouse_left_click',
  Back: 'mouse_back_click',
  Forward: 'mouse_forward_click',
  'Middle button': 'mouse_middle_click',
  'Show Actions Ring': 'actions_ring_open',
  'Shift wheel mode': 'toggle_smart_shift',
  // Where it cannot be drawn the button is left as it is.
  ...(spotlightSupported() ? { 'Spotlight Effects': 'spotlight' } : {}),
  'Do nothing': 'none',
  'Brightness down': 'brightness_down',
  'Brightness up': 'brightness_up',
  Calculator: 'calculator',
  'Close window': 'close_window',
  Copy: 'copy',
  Cut: 'cut',
  'Desktop left': 'desktop_left',
  'Desktop right': 'desktop_right',
  Emoji: 'emoji',
  'Emojis menu': 'emoji',
  'Home folder': 'home_folder',
  Lock: 'lock',
  'Maximize window': 'maximize_window',
  'Minimize window': 'minimize_window',
  'Mute/Unmute speaker': 'volume_mute',
  'New browser tab': 'new_tab',
  Next: 'next_track',
  Paste: 'paste',
  'Play/Pause': 'play_pause',
  Previous: 'prev_track',
  'Print screen': 'print_screen',
  Redo: 'redo',
  'Right Ctrl': 'right_ctrl',
  'Screen capture': 'print_screen',
  'Screenshot area': 'screenshot_area',
  'Show/hide desktop': 'show_desktop',
  'Snap left': 'snap_left',
  'Snap right': 'snap_right',
  'Start menu': 'start_menu',
  Stop: 'stop',
  'Switch application': 'switch_application',
  'Task view': 'task_view',
  Undo: 'undo',
  'Volume down': 'volume_down',
  'Volume up': 'volume_up',
  'Zoom in': 'zoom_in',
  'Zoom out': 'zoom_out',
  'Zoom reset': 'zoom_reset',
  'Backlight down': 'backlight_down',
  'Backlight up': 'backlight_up',
  'Context menu': 'context_menu',
  End: 'end',
  Home: 'home',
  Insert: 'insert',
  'Mute/Unmute microphone': 'mic_mute',
  'Page down': 'page_down',
  'Page up': 'page_up'
};

/** Gesture presets reuse a name for both directions; the direction decides. */
const DIRECTIONAL: Record<string, readonly string[]> = {
  Pan: ['pan_left', 'pan_right', 'pan_up', 'pan_down'],
  Rotate: ['rotate_left', 'rotate_right']
};

/** What the control already does without us, so assigning it changes nothing. */
const NATIVE: Record<string, string> = {
  middle: 'Middle button',
  shift: 'Shift wheel mode',
  forward: 'Forward',
  back: 'Back'
};

const THUMBWHEEL: Record<string, { right: string; left: string }> = {
  'Zoom in/out': { right: 'zoom_in', left: 'zoom_out' },
  'Volume up/down': { right: 'volume_up', left: 'volume_down' },
  'Navigate between tabs': { right: 'tab_next', left: 'tab_prev' },
  'Brightness up/down': { right: 'brightness_up', left: 'brightness_down' },
  'Do nothing': { right: 'none', left: 'none' }
};

/** A shortcut records the symbol that was typed; the helper wants the key it is on (US layout). */
const UNSHIFTED: Record<string, string> = Object.fromEntries([...'!@#$%^&*()_+{}:"~|<>?'].map((c, i) => [c, "1234567890-=[];'`\\,./"[i]!]));

/** "Ctrl + Shift + A" as saved, to "custom:ctrl+shift+a". */
function shortcutId(shortcut: string | undefined): string | undefined {
  return shortcut ? `custom:${shortcut.split(' + ').map((k) => UNSHIFTED[k] ?? k.toLowerCase()).join('+')}` : undefined;
}

/** The helper's id for something to open; only macOS has these. */
function openerId(name: string, target: string | undefined, platform: NodeJS.Platform): string | undefined {
  const kind = OPENERS[name];
  if (platform !== 'darwin' || !kind || !target) return undefined;
  return `open:${kind === 'app' || kind === 'url' ? kind : 'path'}:${target}`;
}

function actionId(name: string, platform: NodeJS.Platform, { shortcut, target, direction }: { shortcut?: string; target?: string; direction?: number } = {}): string | undefined {
  if (name === 'Keyboard shortcut') return shortcutId(shortcut);
  if (direction !== undefined && DIRECTIONAL[name]) return DIRECTIONAL[name]![direction];
  if (platform === 'darwin') {
    if (name === 'Input language') return 'input_language';
    // Named here, as the table below is made for whichever system is running.
    if (name === SPOTLIGHT_ACTION) return 'spotlight';
    if (Object.hasOwn(MAC_UNAVAILABLE, name)) return undefined;
    if (OPENERS[name]) return openerId(name, target, platform);
  }
  return ACTIONS[name];
}

function binding(control: string, a: SavedAssignment, platform: NodeJS.Platform): Binding | undefined {
  // Safari and Finder ignore a mouse's back and forward buttons, so on macOS they are taken over.
  if (a.action === NATIVE[control] && !(platform === 'darwin' && (control === 'back' || control === 'forward'))) return undefined;
  if (a.action !== 'Gestures') {
    const id = actionId(a.action, platform, a);
    return id ? { action: id } : undefined;
  }
  // The top button reports no movement, so it cannot gesture.
  if (control === 'shift') return undefined;
  const names = PRESETS[a.preset ?? 'Virtual desktops'] ?? a.custom ?? [];
  const [left, right, up, down, click] = [0, 1, 2, 3, 4].map((i) =>
    actionId(names[i] ?? 'Do nothing', platform, { shortcut: a.customShortcuts?.[i] ?? undefined, direction: i }) ?? 'none');
  // A custom preset with nothing filled in would swallow the button, so leave it as it is.
  if ([left, right, up, down, click].every((id) => id === 'none')) return undefined;
  return { gestures: { left: left!, right: right!, up: up!, down: down!, click: click! } };
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/** 0% is 200 DPI, the default 50% is the usual 1000, 100% is 4000; in the sensor's steps of 50. */
export function dpiFor(speed: number): number {
  const s = clamp(speed);
  const dpi = s <= 50 ? 200 + s * 16 : 1000 + (s - 50) * 60;
  return Math.round(dpi / 50) * 50;
}

/** What the sensor and wheel do before anything is set, to go back to after an application that changed them. */
const DEFAULTS: Required<NonNullable<SavedProfile['pointScroll']>> = {
  scrollDirection: 'Standard',
  smartShift: true,
  sensitivity: 80,
  scrollMode: 'Ratchet',
  thumbDirection: 'Default',
  pointerSpeed: 50,
  wheelSpeed: 50,
  acceleration: true,
  smoothScrolling: true,
  thumbSpeed: 50
};

/** What a reset writes to the mouse itself. */
export function mouseDefaults(): { dpi: number; smartShift: { mode: 1 | 2; threshold: number } } {
  const { mouse } = helperConfig({ pointScroll: DEFAULTS });
  return { dpi: mouse.dpi!, smartShift: mouse.smartShift! };
}

/** The settings in force while `app` is in front. Its buttons are its own; unset pointer values come from global. */
export function settingsFor(saved: SavedSettings, app: string | null): SavedSettings {
  const profile = app ? saved.apps?.[app] : undefined;
  const global: Record<string, unknown> = { ...saved.pointScroll };
  for (const other of Object.values(saved.apps ?? {})) {
    for (const key of Object.keys(other.pointScroll ?? {}) as (keyof typeof DEFAULTS)[]) global[key] ??= DEFAULTS[key];
  }
  return {
    pointScroll: { ...global, ...profile?.pointScroll },
    buttons: profile ? (profile.buttons ?? {}) : saved.buttons,
    keys: profile ? (profile.keys ?? {}) : saved.keys,
    disabledKeys: saved.disabledKeys
  };
}

/** The helper's ids for the keys named on the Settings page. */
export const disabledIds = (names: readonly unknown[]) =>
  Object.entries(DISABLEABLE_KEYS).filter(([, name]) => names.includes(name)).map(([id]) => id);

export function helperConfig({ pointScroll = {}, buttons = {}, keys = {}, disabledKeys }: SavedSettings,
  platform: NodeJS.Platform = process.platform): HelperConfig {
  const mouse: HelperConfig['mouse'] = {};
  const { pointerSpeed, smartShift, sensitivity, scrollMode } = pointScroll;
  if (typeof pointerSpeed === 'number') mouse.dpi = dpiFor(pointerSpeed);
  // Sent even when nothing is set, so that a mouse starts out with momentum. A lower threshold lets the wheel
  // spin free sooner; 255 never does.
  const threshold = smartShift === false ? 255 : Math.round(1 + (100 - clamp(sensitivity ?? DEFAULTS.sensitivity)) * 0.49);
  mouse.smartShift = { mode: scrollMode === 'Free spin' ? 1 : 2, threshold };
  const {
    wheelSpeed = DEFAULTS.wheelSpeed,
    acceleration = DEFAULTS.acceleration,
    smoothScrolling = DEFAULTS.smoothScrolling,
    thumbSpeed = DEFAULTS.thumbSpeed
  } = pointScroll;
  if (wheelSpeed !== 50 || acceleration || !smoothScrolling) {
    mouse.scroll = { speed: clamp(wheelSpeed), acceleration, smooth: smoothScrolling };
  }
  mouse.thumbSpeed = clamp(thumbSpeed);
  if (pointScroll.scrollDirection === 'Inverted') mouse.invertScroll = true;
  if (pointScroll.thumbDirection === 'Inverted') mouse.invertThumb = true;

  const bound: Record<string, Binding> = {};
  // A control nothing is assigned to still does what the screen shows for it, which for the thumb button and
  // wheel is not what the mouse does by itself.
  const shown = (id: string): SavedAssignment => buttons[id] ?? { action: CONTROLS.find((c) => c.id === id)!.defaultAction };
  for (const control of ['middle', 'shift', 'forward', 'back', 'gesture']) {
    const b = binding(control, shown(control), platform);
    if (b) bound[control] = b;
  }
  if (Object.keys(bound).length) mouse.buttons = bound;

  const wheel = shown('thumbwheel');
  const shortcut = wheel.action === 'Keyboard shortcut' ? shortcutId(wheel.shortcut) : undefined;
  const turns = shortcut ? { right: shortcut, left: shortcut } : THUMBWHEEL[wheel.action];
  if (turns) mouse.thumbwheel = turns;

  const mapped: Record<string, string> = {};
  for (const { id, defaultAction } of KEYS) {
    const saved = keys[id];
    // A key doing what is printed on it is left to the keyboard.
    if (!saved || saved.action === defaultAction) continue;
    const action = actionId(saved.action, platform, saved);
    if (action) mapped[id] = action;
  }
  const keyboard: HelperConfig['keyboard'] = {};
  if (Object.keys(mapped).length) keyboard.keys = mapped;
  if (Array.isArray(disabledKeys)) {
    keyboard.disabled = disabledIds(disabledKeys);
  }
  return { mouse, keyboard };
}

/** Names that need no action of ours: they are settings, or what a control does by itself. */
const CHOICES = new Set(['Do nothing', 'Keyboard shortcut', 'Gestures', 'Horizontal scroll', ...Object.values(NATIVE),
  ...Object.keys(THUMBWHEEL), ...Object.keys(DIRECTIONAL)]);

const cannot = (name: string, platform: NodeJS.Platform = process.platform) => {
  if (CHOICES.has(name)) return false;
  if (platform !== 'darwin') return !ACTIONS[name];
  return Object.hasOwn(MAC_UNAVAILABLE, name) || !(ACTIONS[name] || OPENERS[name] || name === 'Input language' || name === SPOTLIGHT_ACTION);
};

/** The actions the pickers offer that cannot be done on this system. */
export function unavailableActions(platform: NodeJS.Platform = process.platform): string[] {
  const offered = [
    ...[...CONTROLS, ...KEYS].flatMap((c) => [...c.recommended, ...c.other]),
    ...GESTURE_ACTIONS,
    ...Object.values(PRESETS).flat()
  ];
  return [...new Set(offered)].filter((a) => cannot(a, platform));
}

/** The saved assignments that will do nothing here, so that it can be said rather than left out quietly. */
export function unsupported({ buttons = {}, keys = {} }: SavedSettings): { control: string; action: string }[] {
  const defaults = new Map([...CONTROLS, ...KEYS].map((c) => [c.id, c.defaultAction]));
  return Object.entries({ ...buttons, ...keys }).flatMap(([control, saved]) => {
    if (!saved) return [];
    // A control doing what it does anyway is left to the device.
    if (saved.action === defaults.get(control)) return [];
    const names = saved.action === 'Gestures' ? PRESETS[saved.preset ?? 'Virtual desktops'] ?? saved.custom ?? [] : [saved.action];
    return names.filter((name): name is string => Boolean(name) && cannot(name!)).map((action) => ({ control, action }));
  });
}
