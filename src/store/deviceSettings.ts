import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DeviceId } from '../devices';
import { DEFAULTS as BACKLIGHT, useBacklight } from './backlight';
import { INITIAL as NO_ASSIGNMENTS, keyboardKeys, mouseButtons } from './buttons';
import { linuxNames } from './linuxNames';
import { INITIAL as POINT_SCROLL, usePointScroll } from './pointScroll';
import { localSettings } from './storage';

export const DISABLEABLE_KEYS = ['Num lock', 'Caps lock', 'Scroll lock', 'Insert', 'Super (Meta) key'] as const;

/** General and backup settings (spec 3.7, Update 27). Saved only; nothing is applied to a device. */
export interface DeviceSettings {
  swapButtons: boolean;
  windowsLayout: boolean;
  standardFKeys: boolean;
  disabledKeys: string[];
  autoBackup: Record<DeviceId, boolean>;
}

export const DEFAULTS: DeviceSettings = {
  swapButtons: false,
  windowsLayout: true,
  standardFKeys: false,
  disabledKeys: [],
  autoBackup: { mouse: true, keyboard: true }
};

export const useDeviceSettings = create<DeviceSettings>()(
  persist(() => DEFAULTS, { name: 'device-settings', ...linuxNames<DeviceSettings>(), storage: localSettings<DeviceSettings>() })
);

export const update = (patch: Partial<DeviceSettings>) => useDeviceSettings.setState(patch);

/** Puts one device back to its defaults, including its application profiles. The other device is untouched. */
export function resetDevice(id: DeviceId): void {
  useDeviceSettings.setState((s) => ({
    ...(id === 'mouse'
      ? { swapButtons: DEFAULTS.swapButtons }
      : { windowsLayout: DEFAULTS.windowsLayout, standardFKeys: DEFAULTS.standardFKeys, disabledKeys: DEFAULTS.disabledKeys }),
    autoBackup: { ...s.autoBackup, [id]: DEFAULTS.autoBackup[id] }
  }));
  if (id === 'mouse') {
    mouseButtons.use.setState(NO_ASSIGNMENTS);
    usePointScroll.setState(POINT_SCROLL);
  } else {
    keyboardKeys.use.setState(NO_ASSIGNMENTS);
    useBacklight.setState(BACKLIGHT);
  }
}
