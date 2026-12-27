import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DeviceId } from '../devices';
import { DEFAULTS as BACKLIGHT, useBacklight } from './backlight';
import { INITIAL as NO_ASSIGNMENTS, keyboardKeys, mouseButtons } from './buttons';
import { linuxNames } from './linuxNames';
import { INITIAL as POINT_SCROLL, usePointScroll } from './pointScroll';
import { useRing } from './ring';
import { localSettings } from './storage';

/** General and backup settings (spec 3.7, Update 27). Only the disabled keys are applied to a device. */
export interface DeviceSettings {
  swapButtons: boolean;
  windowsLayout: boolean;
  standardFKeys: boolean;
  disabledKeys: string[];
  autoBackup: Record<DeviceId, boolean>;
  /** Devices unpaired from here and not seen since; the home screen leaves them out. */
  removed: DeviceId[];
}

export const DEFAULTS: DeviceSettings = {
  swapButtons: false,
  windowsLayout: true,
  standardFKeys: false,
  disabledKeys: [],
  autoBackup: { mouse: true, keyboard: true },
  removed: []
};

export const useDeviceSettings = create<DeviceSettings>()(
  persist(() => DEFAULTS, { name: 'device-settings', ...linuxNames<DeviceSettings>(), storage: localSettings<DeviceSettings>() })
);

export const update = (patch: Partial<DeviceSettings>) => useDeviceSettings.setState(patch);

export function setRemoved(id: DeviceId, removed: boolean): void {
  const now = useDeviceSettings.getState().removed;
  if (now.includes(id) === removed) return;
  update({ removed: removed ? [...now, id] : now.filter((other) => other !== id) });
}

/** Puts one device back to its defaults, including its application profiles. The other device is untouched. */
export function resetDevice(id: DeviceId): void {
  useRing.setState((s) => ({ profiles: s.profiles.filter((p) => !p.link?.startsWith(`${id}:`)) }));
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
