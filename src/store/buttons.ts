import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CONTROLS, DIRECTIONS, PRESETS, type Control } from '../../shared/catalog/buttons';
import { KEYS } from '../../shared/catalog/keyboard';
import { isMac } from '../platform';
import { linuxNames } from './linuxNames';
import { GLOBAL } from './profiles';
import { localSettings } from './storage';

export { GLOBAL };

export interface Assignment {
  action: string;
  /** Gestures only: a PRESETS key or "Custom". */
  preset?: string;
  /** Actions for the custom preset, in DIRECTIONS order. */
  custom?: string[];
  /** The keys of each custom direction set to Keyboard shortcut, in the same order. */
  customShortcuts?: (string | null)[];
  /** Keyboard shortcut only. */
  shortcut?: string;
  /** What an Open action opens: a bundle id, a path or an address. */
  target?: string;
}

type Profile = Partial<Record<string, Assignment>>;

export interface AssignmentState {
  apps: string[];
  profiles: Record<string, Profile>;
}

export const INITIAL: AssignmentState = { apps: [], profiles: {} };

/** Assignments and application profiles for one device's controls. */
export function createAssignments(controls: readonly Control[], name: string) {
  const use = create<AssignmentState>()(persist(() => INITIAL, { name, ...linuxNames<AssignmentState>(), storage: localSettings<AssignmentState>() }));

  function assignmentOf(state: AssignmentState, profile: string, id: string): Assignment {
    return state.profiles[profile]?.[id] ?? { action: controls.find((c) => c.id === id)!.defaultAction };
  }

  return {
    use,
    useApps: () => use((s) => s.apps),
    assignmentOf,
    assign(profile: string, id: string, patch: Partial<Assignment>): void {
      use.setState((s) => ({
        profiles: {
          ...s.profiles,
          [profile]: { ...s.profiles[profile], [id]: { ...assignmentOf(s, profile, id), ...patch } }
        }
      }));
    },
    addApps(names: string[]): void {
      use.setState((s) => ({ apps: [...s.apps, ...names.filter((n) => !s.apps.includes(n))] }));
    },
    removeApp(app: string): () => void {
      const before = use.getState();
      use.setState((s) => {
        const { [app]: _removed, ...profiles } = s.profiles;
        return { apps: s.apps.filter((a) => a !== app), profiles };
      });
      return () => use.setState({ apps: before.apps, profiles: before.profiles });
    }
  };
}

export type Assignments = ReturnType<typeof createAssignments>;

export const mouseButtons = createAssignments(CONTROLS, 'buttons');
export const keyboardKeys = createAssignments(KEYS, 'keys');

export const presetOf = (a: Assignment) => a.preset ?? 'Virtual desktops';

export function gestureActions(a: Assignment): readonly string[] {
  return PRESETS[presetOf(a)] ?? a.custom ?? DIRECTIONS.map(() => 'Do nothing');
}

const MAC_KEYS: Record<string, string> = { Ctrl: 'Control', Alt: 'Option', Super: 'Command' };

/** A saved shortcut as shown. It is saved with the same names on every system. */
export const shortcutLabel = (shortcut: string, mac = isMac) =>
  (mac ? shortcut.split(' + ').map((k) => MAC_KEYS[k] ?? k).join(' + ') : shortcut);

/** Lines shown on the device image, above the control's name. */
export function calloutLines(a: Assignment): string[] {
  if (a.action === 'Gestures') return ['Gestures', presetOf(a)];
  if (a.action === 'Keyboard shortcut') return ['Keyboard shortcut', shortcutLabel(a.shortcut ?? '') || 'None'];
  return [a.action];
}

/** "Ctrl + Shift + A" from a key press; null while only modifiers are held. */
export function shortcutFrom(e: { key: string; code?: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean },
  mac = isMac): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return null;
  // With Option held, macOS gives the symbol typed rather than the key it is on.
  const held = mac && e.altKey ? /^(?:Key|Digit)(.)$/.exec(e.code ?? '')?.[1] : undefined;
  const key = held ?? (e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super', key].filter(Boolean).join(' + ');
}
