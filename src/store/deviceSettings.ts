import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DeviceId } from '../devices';
import { linuxNames } from './linuxNames';
import { localSettings } from './storage';

/** General settings (spec 3.7). Only the disabled keys are applied to a device. */
export interface DeviceSettings {
  swapButtons: boolean;
  windowsLayout: boolean;
  standardFKeys: boolean;
  disabledKeys: string[];
  /** Devices unpaired from here and not seen since; the home screen leaves them out. */
  removed: DeviceId[];
}

export const DEFAULTS: DeviceSettings = {
  swapButtons: false,
  windowsLayout: true,
  standardFKeys: false,
  disabledKeys: [],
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
