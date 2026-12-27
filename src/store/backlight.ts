import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';

export const PATTERNS = ['Static', 'Contrast', 'Breathing', 'Waves', 'Reaction', 'Random'] as const;

/** 41 stops: 5 to 55 seconds in steps of 5, then 1 to 30 minutes. */
export const DURATIONS: readonly number[] = [
  ...Array.from({ length: 11 }, (_, i) => (i + 1) * 5),
  ...Array.from({ length: 30 }, (_, i) => (i + 1) * 60)
];

export const durationLabel = (i: number) => {
  const s = DURATIONS[i]!;
  return s < 60 ? `${s} sec` : s === 60 ? '1 min' : `${s / 60} mins`;
};

/** 'None' is what the keyboard reports when it is set to an effect not offered here. */
export type Pattern = (typeof PATTERNS)[number] | 'None';

export interface Backlight {
  on: boolean;
  /** Index into DURATIONS. */
  duration: number;
  auto: boolean;
  /** Manual brightness, 0 to 7. */
  level: number;
  batterySaving: boolean;
  pattern: Pattern;
}

export const DEFAULTS: Backlight = { on: true, duration: 5, auto: true, level: 4, batterySaving: true, pattern: 'Static' };

export const useBacklight = create<Backlight>()(
  persist(() => DEFAULTS, { name: 'backlight', storage: localSettings<Backlight>() })
);

export const update = (patch: Partial<Backlight>) => useBacklight.setState(patch);

export const isDefault = (b: Backlight) => (Object.keys(DEFAULTS) as (keyof Backlight)[]).every((k) => b[k] === DEFAULTS[k]);

export function calloutLines(view: 'backlighting' | 'effects', b: Backlight): string[] {
  if (!b.on) return ['Disabled'];
  if (view === 'effects') return [`Pattern: ${b.pattern}`];
  return [`Time Duration: ${durationLabel(b.duration)}`, `Brightness: ${b.auto ? 'Auto' : `Level ${b.level}`}`];
}
