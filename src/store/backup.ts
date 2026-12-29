/**
 * The settings as one readable file: every button, key and ring slot with what it does, and the main screen's
 * choices, so that it can be read, edited and taken to another computer. Flow's pairing and monitor
 * arrangement are not part of it, as they belong to one computer.
 */
import type { AppInfo } from '../../shared/apps';
import { CONTROLS, GESTURE_ACTIONS, PRESETS, type Control } from '../../shared/catalog/buttons';
import { DISABLEABLE_KEYS, KEYS } from '../../shared/catalog/keyboard';
import { DEFAULT_SLOTS, SLOT_COUNT } from '../../shared/catalog/ring';
import type { KeyboardOption } from '../../shared/devices';
import { useAppSettings } from './appSettings';
import { useAppearance, type HomeView } from './appearance';
import { useCustomApps } from './apps';
import { DEFAULTS as BACKLIGHT, DURATIONS, PATTERNS, useBacklight, type Backlight } from './backlight';
import { gestureActions, INITIAL as NO_ASSIGNMENTS, keyboardKeys, mouseButtons, presetOf, type Assignment, type AssignmentState } from './buttons';
import { DEFAULTS as DEVICE, useDeviceSettings } from './deviceSettings';
import { useKeyboardLayout, layoutName, type Shape } from './keyboardLayout';
import { useLanguage } from './language';
import { renameSaved } from './linuxNames';
import { DEFAULTS as POINTER, INITIAL as NO_POINTER, settingsOf, usePointScroll, type PointScrollSettings } from './pointScroll';
import { GLOBAL } from './profiles';
import { INITIAL as NO_RING, profileOf, tabOf, useRing, type RingProfile, type RingState } from './ring';
import { describeLink, tryDescribeLink } from './ringLinks';
import { useShare } from './share';
import { useSmartActions, type SmartAction } from './smartActions';
import { isColour, type Theme } from './theme';

export const PARTS = ['mouse', 'keyboard', 'actionsRing', 'smartActions', 'appSettings'] as const;
export type Part = (typeof PARTS)[number];

interface PointerState { apps: string[]; profiles: Record<string, Partial<PointScrollSettings>> }

export interface Backup {
  mouse?: { buttons: AssignmentState; pointer: PointerState; swapButtons: boolean };
  keyboard?: { keys: AssignmentState; backlight: Backlight; disabledKeys: string[]; options: KeyboardOption };
  actionsRing?: Pick<RingState, 'size' | 'shortcut' | 'adaptToApp' | 'profiles' | 'active'>;
  smartActions?: SmartAction[];
  appSettings?: {
    language: string;
    layout: { id: string; shape: Shape };
    theme: string;
    ownThemes: Theme[];
    homeView: HomeView;
    switches: Record<string, boolean>;
    /** Which kinds of copy are shared with other computers. */
    sharing: Record<'on' | 'text' | 'images' | 'files', boolean>;
    applications: AppInfo[];
  };
}

const ALL = 'allApplications';
/** The ring's slots, clockwise from the top. */
const PLACES = ['top', 'topRight', 'right', 'bottomRight', 'bottom', 'bottomLeft', 'left', 'topLeft'] as const;
const WAYS = ['left', 'right', 'up', 'down', 'click'] as const;

/* Writing */

function describeAssignment(control: Control, set: Assignment | undefined) {
  const a = set ?? { action: control.defaultAction };
  return {
    name: control.name,
    action: a.action,
    ...(a.shortcut ? { shortcut: a.shortcut } : {}),
    ...(a.action === 'Gestures' ? { preset: presetOf(a), gestures: Object.fromEntries(WAYS.map((w, i) => [w, gestureActions(a)[i] ?? 'Do nothing'])) } : {}),
    // Marks what was chosen by hand, even where it matches what the control does anyway.
    ...(set ? { set: true } : {})
  };
}

function describeAssignments(controls: readonly Control[], state: AssignmentState) {
  const profile = (name: string) => Object.fromEntries(controls.map((c) => [c.id, describeAssignment(c, state.profiles[name]?.[c.id])]));
  return { [ALL]: profile(GLOBAL), applications: Object.fromEntries(state.apps.map((app) => [app, profile(app)])) };
}

function describePointer(state: PointerState) {
  const global = state.profiles[GLOBAL] ?? {};
  return {
    [ALL]: { ...settingsOf(state, GLOBAL), set: Object.keys(global) },
    // An application keeps only what differs for it; the rest follows the settings for all.
    applications: Object.fromEntries(state.apps.map((app) => [app, { ...state.profiles[app] }]))
  };
}

const describeRing = (ring: NonNullable<Backup['actionsRing']>) => ({
  size: ring.size,
  openShortcut: ring.shortcut,
  adaptToApp: ring.adaptToApp,
  rings: ring.profiles.map((p) => ({
    id: p.id,
    name: p.name,
    usedFor: p.link ? tryDescribeLink(p.link)?.details ?? p.link : p.app ?? 'All applications',
    application: p.app,
    ...(p.link ? { openedBy: p.link } : {}),
    ...(p.renamed ? { renamed: true } : {}),
    ...(profileOf(ring as RingState, tabOf(p))?.id === p.id ? { inUse: true } : {}),
    slots: Object.fromEntries(PLACES.map((place, i) => [place, p.slots[i] ?? null]))
  }))
});

export function writeFile(backup: Backup, when: Date): string {
  const { mouse, keyboard, actionsRing, smartActions, appSettings } = backup;
  return JSON.stringify({
    app: 'logi-clone',
    version: 2,
    saved: when.toISOString(),
    ...(mouse ? { mouse: { buttons: describeAssignments(CONTROLS, mouse.buttons), pointAndScroll: describePointer(mouse.pointer), swapButtons: mouse.swapButtons } } : {}),
    ...(keyboard ? {
      keyboard: {
        keys: describeAssignments(KEYS, keyboard.keys),
        backlight: (({ duration, ...rest }) => ({ ...rest, turnOffAfterSeconds: DURATIONS[duration] }))(keyboard.backlight),
        disabledKeys: keyboard.disabledKeys,
        ...keyboard.options
      }
    } : {}),
    ...(actionsRing ? { actionsRing: describeRing(actionsRing) } : {}),
    ...(smartActions ? { smartActions: smartActions.map(({ name, trigger, steps, label }) => ({ name, trigger, steps, label })) } : {}),
    ...(appSettings ? {
      appSettings: {
        language: appSettings.language,
        keyboardLayout: { ...appSettings.layout, name: layoutName(appSettings.layout.id) },
        theme: appSettings.theme,
        ownThemes: appSettings.ownThemes,
        homeView: appSettings.homeView,
        notificationsAndSwitches: appSettings.switches,
        applications: appSettings.applications,
        sharing: appSettings.sharing
      }
    } : {})
  }, null, 2);
}

/** What the window holds now; `options` are the settings the keyboard itself keeps, where it has said. */
export function currentSettings(options: KeyboardOption): Backup {
  const { apps, profiles } = mouseButtons.use.getState();
  const keys = keyboardKeys.use.getState();
  const pointer = usePointScroll.getState();
  const device = useDeviceSettings.getState();
  const ring = useRing.getState();
  const look = useAppearance.getState();
  return {
    mouse: { buttons: { apps, profiles }, pointer: { apps: pointer.apps, profiles: pointer.profiles }, swapButtons: device.swapButtons },
    keyboard: { keys: { apps: keys.apps, profiles: keys.profiles }, backlight: useBacklight.getState(), disabledKeys: device.disabledKeys, options },
    actionsRing: { size: ring.size, shortcut: ring.shortcut, adaptToApp: ring.adaptToApp, profiles: ring.profiles, active: ring.active },
    smartActions: useSmartActions.getState().saved,
    appSettings: {
      language: useLanguage.getState().choice,
      layout: { id: useKeyboardLayout.getState().id, shape: useKeyboardLayout.getState().shape },
      theme: look.theme,
      ownThemes: look.mine,
      homeView: look.view,
      switches: useAppSettings.getState(),
      applications: useCustomApps.getState().custom,
      sharing: (({ on, text, images, files }) => ({ on, text, images, files }))(useShare.getState())
    }
  };
}

export const writeBackup = (options: KeyboardOption, when: Date) => writeFile(currentSettings(options), when);

/* Reading. A file may come from anywhere, so only what is known is taken. */

type Loose = Record<string, unknown>;
const object = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {});
const text = (v: unknown, most = 100): v is string => typeof v === 'string' && v.length > 0 && v.length <= most;
const oneOf = <T>(v: unknown, list: readonly T[], otherwise: T): T => (list.includes(v as T) ? (v as T) : otherwise);
const flag = (v: unknown, otherwise: boolean) => (typeof v === 'boolean' ? v : otherwise);
const percent = (v: unknown, otherwise: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : otherwise);
/** Names of applications, without any that would reach into the objects holding them. */
const appNames = (o: Loose) => Object.keys(o).filter((a) => text(a) && a !== '__proto__' && a !== GLOBAL).slice(0, 100);

function readAssignment(control: Control, value: unknown): Assignment | null {
  const v = object(value);
  const action = renameSaved(v.action) as string;
  if (![control.defaultAction, ...control.recommended, ...control.other].includes(action)) return null;
  const found: Assignment = { action };
  if (text(v.shortcut)) found.shortcut = v.shortcut;
  if (action === 'Gestures') {
    const preset = oneOf(v.preset, [...Object.keys(PRESETS), 'Custom'], 'Virtual desktops');
    const written = object(v.gestures);
    const ways = WAYS.map((w, i) => oneOf(renameSaved(written[w]), [...GESTURE_ACTIONS, ...Object.values(PRESETS).flat()], PRESETS[preset]?.[i] ?? 'Do nothing'));
    // Directions edited by hand under a preset's name make it a custom one.
    const own = Object.keys(written).length > 0 && ways.some((a, i) => a !== PRESETS[preset]?.[i]);
    if (own || preset === 'Custom') Object.assign(found, { preset: 'Custom', custom: ways });
    else if (preset !== 'Virtual desktops') found.preset = preset;
  }
  // What only restates the control's own function is left out, unless it was chosen by hand.
  const plain = action === control.defaultAction && Object.keys(found).length === 1;
  return v.set === true || !plain ? found : null;
}

function readAssignments(controls: readonly Control[], value: unknown): AssignmentState {
  const v = object(value);
  const apps = appNames(object(v.applications));
  const profile = (from: unknown) => Object.fromEntries(controls.flatMap((c) => {
    const found = readAssignment(c, object(from)[c.id]);
    return found ? [[c.id, found]] : [];
  }));
  const profiles = Object.fromEntries([GLOBAL, ...apps].map((a) => [a, profile(a === GLOBAL ? v[ALL] : object(v.applications)[a])] as const));
  return { apps, profiles: Object.fromEntries(Object.entries(profiles).filter(([, p]) => Object.keys(p).length)) };
}

function readPointerValues(value: unknown): Partial<PointScrollSettings> {
  const v = object(value);
  const found: Partial<PointScrollSettings> = {};
  if (v.scrollDirection === 'Standard' || v.scrollDirection === 'Inverted') found.scrollDirection = v.scrollDirection;
  if (v.scrollMode === 'Ratchet' || v.scrollMode === 'Free spin') found.scrollMode = v.scrollMode;
  if (v.thumbDirection === 'Default' || v.thumbDirection === 'Inverted') found.thumbDirection = v.thumbDirection;
  if (typeof v.smoothScrolling === 'boolean') found.smoothScrolling = v.smoothScrolling;
  if (typeof v.smartShift === 'boolean') found.smartShift = v.smartShift;
  for (const key of ['sensitivity', 'thumbSpeed', 'pointerSpeed'] as const) {
    if (typeof v[key] === 'number') found[key] = percent(v[key], POINTER[key]);
  }
  return found;
}

function readPointer(value: unknown): PointerState {
  const v = object(value);
  const set = Array.isArray(object(v[ALL]).set) ? (object(v[ALL]).set as unknown[]) : [];
  const all = readPointerValues(v[ALL]);
  const global = Object.fromEntries(Object.entries(all).filter(([k, now]) => set.includes(k) || now !== POINTER[k as keyof PointScrollSettings]));
  const apps = appNames(object(v.applications));
  const profiles = Object.fromEntries([GLOBAL, ...apps].map((a) => [a, a === GLOBAL ? global : readPointerValues(object(v.applications)[a])] as const));
  return { apps, profiles: Object.fromEntries(Object.entries(profiles).filter(([, p]) => Object.keys(p).length)) };
}

function readBacklight(value: unknown): Backlight {
  const v = object(value);
  const seconds = DURATIONS.indexOf(v.turnOffAfterSeconds as number);
  return {
    on: flag(v.on, BACKLIGHT.on),
    duration: seconds < 0 ? BACKLIGHT.duration : seconds,
    auto: flag(v.auto, BACKLIGHT.auto),
    level: typeof v.level === 'number' && v.level >= 0 && v.level <= 7 ? Math.round(v.level) : BACKLIGHT.level,
    batterySaving: flag(v.batterySaving, BACKLIGHT.batterySaving),
    pattern: oneOf(v.pattern, [...PATTERNS, 'None'] as const, BACKLIGHT.pattern)
  };
}

function readRing(value: unknown): Backup['actionsRing'] {
  const v = object(value);
  const taken = new Set<string>();
  const inUse: RingProfile[] = [];
  const profiles = (Array.isArray(v.rings) ? v.rings.slice(0, 200) : []).flatMap((entry): RingProfile[] => {
    const r = object(entry);
    if (!text(r.name)) return [];
    let link: string | undefined;
    if (text(r.openedBy, 200)) {
      try { describeLink(r.openedBy); link = r.openedBy; } catch { return []; }
    }
    const id = text(r.id) && !taken.has(r.id) ? r.id : crypto.randomUUID();
    taken.add(id);
    const slots = object(r.slots);
    const profile: RingProfile = {
      id, name: r.name, app: !link && text(r.application) ? r.application : null,
      ...(link ? { link } : {}), ...(r.renamed === true ? { renamed: true } : {}),
      slots: PLACES.slice(0, SLOT_COUNT).map((place) => { const a = renameSaved(slots[place]); return text(a) ? a : null; })
    };
    if (r.inUse === true) inUse.push(profile);
    return [profile];
  });
  // There is always a ring for all applications.
  if (!profiles.some((p) => p.app === null && !p.link)) profiles.unshift({ ...NO_RING.profiles[0]!, slots: [...DEFAULT_SLOTS] });
  const general = profiles.find((p) => p.app === null && !p.link)!;
  return {
    size: oneOf(v.size, ['Small', 'Medium (Default)', 'Large'] as const, NO_RING.size),
    shortcut: text(v.openShortcut) ? v.openShortcut : '',
    adaptToApp: flag(v.adaptToApp, NO_RING.adaptToApp),
    profiles,
    active: Object.fromEntries([['', general.id], ...inUse.map((p) => [tabOf(p), p.id])])
  };
}

const readSmartActions = (value: unknown): SmartAction[] => (Array.isArray(value) ? value.slice(0, 200) : []).flatMap((entry) => {
  const a = object(entry);
  if (!text(a.name) || !text(a.trigger) || !Array.isArray(a.steps) || !a.steps.length) return [];
  return [{ id: crypto.randomUUID(), name: a.name, trigger: a.trigger, steps: a.steps.slice(0, 50).filter((s) => text(s)) as string[], label: text(a.label) ? a.label : '' }];
});

function readAppSettings(value: unknown): Backup['appSettings'] {
  const v = object(value);
  const layout = object(v.keyboardLayout);
  const ownThemes = (Array.isArray(v.ownThemes) ? v.ownThemes : []).flatMap((entry): Theme[] => {
    const theme = object(entry);
    return text(theme.name) && isColour(theme.bg) && isColour(theme.accent)
      ? [{ name: theme.name, bg: theme.bg, accent: theme.accent, card: isColour(theme.card) ? theme.card : null }] : [];
  }).slice(-3);
  const switches = object(v.notificationsAndSwitches);
  const sharing = object(v.sharing);
  return {
    language: text(v.language) ? v.language : 'system',
    layout: { id: text(layout.id) ? layout.id : 'us', shape: oneOf(layout.shape, ['auto', 'ansi', 'iso'] as const, 'auto') },
    theme: text(v.theme) ? v.theme : 'graphite',
    ownThemes,
    sharing: { on: flag(sharing.on, true), text: flag(sharing.text, true), images: flag(sharing.images, true), files: flag(sharing.files, true) },
    homeView: oneOf(v.homeView, ['cards', 'grid', 'list'] as const, 'cards'),
    switches: Object.fromEntries(Object.keys(useAppSettings.getState()).flatMap((k) => (typeof switches[k] === 'boolean' ? [[k, switches[k] as boolean]] : []))),
    applications: (Array.isArray(v.applications) ? v.applications.slice(0, 200) : []).flatMap((entry) => {
      const a = object(entry);
      // An icon is only ever a picture written into the file itself.
      return text(a.name) ? [{ name: a.name, ...(typeof a.icon === 'string' && a.icon.startsWith('data:image/') && a.icon.length < 500_000 ? { icon: a.icon } : {}) }] : [];
    })
  };
}

function readVersion2(file: Loose): Backup {
  const found: Backup = {};
  if (file.mouse) {
    const m = object(file.mouse);
    found.mouse = { buttons: readAssignments(CONTROLS, m.buttons), pointer: readPointer(m.pointAndScroll), swapButtons: flag(m.swapButtons, false) };
  }
  if (file.keyboard) {
    const k = object(file.keyboard);
    found.keyboard = {
      keys: readAssignments(KEYS, k.keys),
      backlight: readBacklight(k.backlight),
      disabledKeys: (Array.isArray(k.disabledKeys) ? k.disabledKeys : []).filter((n): n is string => Object.values(DISABLEABLE_KEYS).includes(n as string)),
      options: {
        ...(typeof k.standardFKeys === 'boolean' ? { standardFKeys: k.standardFKeys } : {}),
        ...(typeof k.osLayout === 'boolean' ? { osLayout: k.osLayout } : {})
      }
    };
  }
  if (file.actionsRing) found.actionsRing = readRing(file.actionsRing);
  if (file.smartActions) found.smartActions = readSmartActions(file.smartActions);
  if (file.appSettings) found.appSettings = readAppSettings(file.appSettings);
  return found;
}

/** The first form of the file held each store's saved text. It is brought to today's form and read like any other. */
function fromVersion1(stores: Loose): Backup {
  const states: [string, { persist: { getOptions(): { version?: number; migrate?: (state: unknown, version: number) => unknown } } }][] = [
    ['buttons', mouseButtons.use], ['keys', keyboardKeys.use], ['point-scroll', usePointScroll], ['actions-ring', useRing], ['smart-actions', useSmartActions],
    ['backlight', useBacklight], ['device-settings', useDeviceSettings], ['app-settings', useAppSettings], ['language', useLanguage],
    ['custom-apps', useCustomApps], ['keyboard-layout', useKeyboardLayout], ['appearance', useAppearance]
  ];
  const old = new Map<string, Loose>();
  for (const [name, store] of states) {
    if (typeof stores[name] !== 'string') continue;
    const saved = JSON.parse(stores[name] as string) as { state?: unknown; version?: number };
    if (!saved || typeof saved.state !== 'object' || saved.state === null) throw new Error('not a backup');
    const { version = 0, migrate } = store.persist.getOptions();
    old.set(name, object((saved.version ?? 0) < version && migrate ? migrate(saved.state, saved.version ?? 0) : saved.state));
  }
  if (!old.size) return {};
  const has = (...names: string[]) => names.some((n) => old.has(n));
  const of = <T>(name: string, initial: T): T => ({ ...initial, ...old.get(name) });
  const device = of('device-settings', DEVICE);
  const look = of('appearance', { theme: 'graphite', mine: [] as Theme[], view: 'cards' as HomeView });
  const backup: Backup = {
    ...(has('buttons', 'point-scroll') ? { mouse: { buttons: of('buttons', NO_ASSIGNMENTS), pointer: of('point-scroll', NO_POINTER), swapButtons: device.swapButtons } } : {}),
    ...(has('keys', 'backlight') ? { keyboard: { keys: of('keys', NO_ASSIGNMENTS), backlight: of('backlight', BACKLIGHT), disabledKeys: device.disabledKeys, options: {} } } : {}),
    ...(has('actions-ring') ? { actionsRing: of('actions-ring', NO_RING) } : {}),
    ...(has('smart-actions') ? { smartActions: of('smart-actions', { saved: [] as SmartAction[] }).saved } : {}),
    ...(has('app-settings', 'language', 'custom-apps', 'keyboard-layout', 'appearance') ? {
      appSettings: {
        language: of('language', { choice: 'system' }).choice,
        layout: of('keyboard-layout', { id: 'us', shape: 'auto' as Shape }),
        theme: look.theme, ownThemes: look.mine, homeView: look.view,
        switches: of('app-settings', {} as Record<string, boolean>),
        applications: of('custom-apps', { custom: [] as AppInfo[] }).custom,
        sharing: { on: true, text: true, images: true, files: true }
      }
    } : {})
  };
  return readVersion2(JSON.parse(writeFile(backup, new Date(0))) as Loose);
}

/** What a backup file holds; throws when the file is something else. */
export function readBackup(contents: string): Backup {
  const file = object(JSON.parse(contents));
  if (file.app !== 'logi-clone') throw new Error('not a backup');
  const found = file.version === 2 ? readVersion2(file) : file.version === 1 ? fromVersion1(object(file.stores)) : {};
  if (!Object.keys(found).length) throw new Error('not a backup');
  return found;
}

/** Puts the chosen parts in place of the present ones. What the keyboard keeps is the caller's to write to it. */
export function restoreBackup(backup: Backup, parts: readonly Part[]): void {
  const chosen = <P extends Part>(part: P): Backup[P] => (parts.includes(part) ? backup[part] : undefined);
  // Rings first: assigning "Show Actions Ring" makes a ring for any that has none yet.
  const ring = chosen('actionsRing');
  if (ring) useRing.setState(ring);
  const smart = chosen('smartActions');
  if (smart) useSmartActions.setState({ saved: smart });
  const app = chosen('appSettings');
  if (app) {
    // Applications added by hand are joined to those here, which the other parts may name.
    useCustomApps.setState((s) => ({ custom: [...s.custom.filter((a) => !app.applications.some((n) => n.name === a.name)), ...app.applications] }));
    useLanguage.setState({ choice: app.language });
    useKeyboardLayout.setState(app.layout);
    useAppearance.setState({ theme: app.theme, mine: app.ownThemes, view: app.homeView, draft: null });
    useAppSettings.setState(app.switches);
    useShare.setState(app.sharing);
  }
  const mouse = chosen('mouse');
  if (mouse) {
    mouseButtons.use.setState(mouse.buttons);
    usePointScroll.setState(mouse.pointer);
    useDeviceSettings.setState({ swapButtons: mouse.swapButtons });
  }
  const keyboard = chosen('keyboard');
  if (keyboard) {
    keyboardKeys.use.setState(keyboard.keys);
    useBacklight.setState(keyboard.backlight);
    useDeviceSettings.setState({ disabledKeys: keyboard.disabledKeys });
  }
}
