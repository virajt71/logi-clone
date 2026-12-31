import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { GLOBAL, type AppStore } from './profiles';
import { localSettings } from './storage';

/** Mouse settings (spec 3.6), stored here and passed to the mouse by deviceSync.ts. Percentages are 0-100. */
export interface PointScrollSettings {
  scrollDirection: 'Inverted' | 'Standard';
  smoothScrolling: boolean;
  smartShift: boolean;
  sensitivity: number;
  scrollMode: 'Free spin' | 'Ratchet';
  thumbSpeed: number;
  thumbDirection: 'Default' | 'Inverted';
  pointerSpeed: number;
  /** The main wheel: 50 is the speed the mouse has by itself. */
  wheelSpeed: number;
  acceleration: boolean;
}

export const DEFAULTS: PointScrollSettings = {
  scrollDirection: 'Standard',
  smoothScrolling: true,
  smartShift: true,
  sensitivity: 80,
  scrollMode: 'Ratchet',
  thumbSpeed: 50,
  thumbDirection: 'Default',
  pointerSpeed: 50,
  wheelSpeed: 50,
  acceleration: true
};

interface PointScrollState {
  apps: string[];
  profiles: Record<string, Partial<PointScrollSettings>>;
}

export const INITIAL: PointScrollState = { apps: [], profiles: {} };

/** Version 0 was one flat set of values; it becomes the global profile. */
export function migratePointScroll(saved: unknown, version: number): PointScrollState {
  return version === 0 ? { apps: [], profiles: { [GLOBAL]: saved as PointScrollSettings } } : (saved as PointScrollState);
}

export const usePointScroll = create<PointScrollState>()(
  persist(() => INITIAL, {
    name: 'point-scroll',
    version: 1,
    migrate: migratePointScroll,
    storage: localSettings<PointScrollState>()
  })
);

export const settingsOf = (s: PointScrollState, profile: string): PointScrollSettings => ({ ...DEFAULTS, ...s.profiles[profile] });

export const update = (profile: string, patch: Partial<PointScrollSettings>) =>
  usePointScroll.setState((s) => ({ profiles: { ...s.profiles, [profile]: { ...s.profiles[profile], ...patch } } }));

export const pointScrollApps: AppStore = {
  useApps: () => usePointScroll((s) => s.apps),
  addApps: (names) => usePointScroll.setState((s) => ({ apps: [...s.apps, ...names.filter((n) => !s.apps.includes(n))] })),
  removeApp: (app) => {
    const before = usePointScroll.getState();
    usePointScroll.setState((s) => {
      const { [app]: _removed, ...profiles } = s.profiles;
      return { apps: s.apps.filter((a) => a !== app), profiles };
    });
    return () => usePointScroll.setState({ apps: before.apps, profiles: before.profiles });
  }
};

export type PanelId = 'scroll' | 'thumb' | 'pointer';

const onOff = (v: boolean) => (v ? 'On' : 'Off');

/** Live values shown on the device image. The scroll mode is deliberately not listed (spec 3.6). */
export function calloutLines(id: PanelId, s: PointScrollSettings): string[] {
  if (id === 'scroll') {
    return [`Speed: ${s.wheelSpeed}%`, `Acceleration: ${onOff(s.acceleration)}`, `Scroll direction: ${s.scrollDirection}`, `Smooth scrolling: ${onOff(s.smoothScrolling)}`, `SmartShift: ${onOff(s.smartShift)}`];
  }
  if (id === 'thumb') return [`Speed: ${s.thumbSpeed}%`, `Scroll direction: ${s.thumbDirection}`];
  return [`Speed: ${s.pointerSpeed}%`];
}
