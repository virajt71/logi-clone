import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { readSpotlight, resetSpotlight, SPOTLIGHT_DEFAULTS, type SpotlightSettings } from '../../shared/spotlight';
import { localSettings } from './storage';

export const useSpotlight = create<SpotlightSettings>()(
  persist(() => SPOTLIGHT_DEFAULTS, {
    name: 'spotlight', storage: localSettings<SpotlightSettings>(), merge: (saved) => readSpotlight(saved)
  })
);

export const resetSpotlightSliders = () => useSpotlight.setState(resetSpotlight);
export const updateSpotlight = (patch: Partial<SpotlightSettings>) => useSpotlight.setState((s) => readSpotlight({ ...s, ...patch }));
