import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';

/** Application Settings toggles (spec 3.12). Saved only; none of them changes behaviour. */
export const useAppSettings = create<Record<string, boolean>>()(
  persist(
    (): Record<string, boolean> => ({
      autoUpdate: true, pluginBackground: true, overlay: true, newActionPicker: false,
      starRatings: true, pluginWarning: true, lowBattery: true, lockKeys: true, micMute: true,
      analytics: false, recommendations: false
    }),
    { name: 'app-settings', storage: localSettings<Record<string, boolean>>() }
  )
);
