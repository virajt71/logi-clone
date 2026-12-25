import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CONTROLS, DIRECTIONS, PRESETS, type ControlId } from '../buttonsData';
import { localSettings } from './storage';

export const GLOBAL = 'global';

export interface Assignment {
  action: string;
  /** Gestures only: a PRESETS key or "Custom". */
  preset?: string;
  /** Actions for the custom preset, in DIRECTIONS order. */
  custom?: string[];
  /** Keyboard shortcut only. */
  shortcut?: string;
}

type Profile = Partial<Record<ControlId, Assignment>>;

export interface ButtonsState {
  apps: string[];
  profiles: Record<string, Profile>;
}

export const INITIAL: ButtonsState = { apps: [], profiles: {} };

export const useButtons = create<ButtonsState>()(
  persist(() => INITIAL, { name: 'buttons', storage: localSettings<ButtonsState>() })
);

const control = (id: ControlId) => CONTROLS.find((c) => c.id === id)!;

export function assignmentOf(state: ButtonsState, profile: string, id: ControlId): Assignment {
  return state.profiles[profile]?.[id] ?? { action: control(id).defaultAction };
}

export function assign(profile: string, id: ControlId, patch: Partial<Assignment>): void {
  useButtons.setState((s) => ({
    profiles: {
      ...s.profiles,
      [profile]: { ...s.profiles[profile], [id]: { ...assignmentOf(s, profile, id), ...patch } }
    }
  }));
}

export const presetOf = (a: Assignment) => a.preset ?? 'Virtual desktops';

export function gestureActions(a: Assignment): readonly string[] {
  return PRESETS[presetOf(a)] ?? a.custom ?? DIRECTIONS.map(() => 'Do nothing');
}

/** Lines shown on the device image, above the control's name. */
export function calloutLines(a: Assignment): string[] {
  if (a.action === 'Gestures') return ['Gestures', presetOf(a)];
  if (a.action === 'Keyboard shortcut') return ['Keyboard shortcut', a.shortcut || 'None'];
  return [a.action];
}

/** Other controls already using this action (spec 7.2 row 2). Shortcuts only clash when the keys match. */
export function conflicts(state: ButtonsState, profile: string, id: ControlId): string[] {
  const mine = assignmentOf(state, profile, id);
  if (mine.action === 'Do nothing' || (mine.action === 'Keyboard shortcut' && !mine.shortcut)) return [];
  return CONTROLS.filter((c) => {
    const other = assignmentOf(state, profile, c.id);
    return c.id !== id && other.action === mine.action && other.shortcut === mine.shortcut;
  }).map((c) => c.name);
}

export function addApps(names: string[]): void {
  useButtons.setState((s) => ({ apps: [...s.apps, ...names.filter((n) => !s.apps.includes(n))] }));
}

export function removeApp(name: string): void {
  useButtons.setState((s) => {
    const { [name]: _removed, ...profiles } = s.profiles;
    return { apps: s.apps.filter((a) => a !== name), profiles };
  });
}

/** "Ctrl + Shift + A" from a key press; null while only modifiers are held. */
export function shortcutFrom(e: { key: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return null;
  const key = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super', key].filter(Boolean).join(' + ');
}
