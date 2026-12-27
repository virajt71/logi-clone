/** The devices the helper sees, for the battery and connection badge on every page. */
import { create } from 'zustand';
import type { ConnectedDevice } from '../../shared/devices';
import type { DeviceId } from '../devices';
import { setRemoved } from './deviceSettings';

export const useConnected = create<{ devices: ConnectedDevice[] }>()(() => ({ devices: [] }));

/** The device of this kind to show: one that can be reached, where there are several. */
export function deviceOf(devices: ConnectedDevice[], id: DeviceId): ConnectedDevice | null {
  const kind = devices.filter((d) => d.kind === id);
  return kind.find((d) => d.online) ?? kind[0] ?? null;
}

/** Unpairs a device. Only once the receiver no longer has it is it taken off the home screen. */
export async function removeDevice(kind: DeviceId, id: string): Promise<string | null> {
  if (!window.deviceBridge) return 'The device helper is not running';
  const error = await window.deviceBridge.remove(id).catch(() => 'The request could not be sent');
  if (!error) setRemoved(kind, true);
  return error;
}

const bridge = typeof window === 'undefined' ? undefined : window.deviceBridge;
if (bridge) {
  let told = false;
  bridge.onChange((devices) => {
    told = true;
    useConnected.setState({ devices });
  });
  // A change pushed while this was on its way is newer.
  void bridge.list().then((devices) => {
    if (!told) useConnected.setState({ devices });
  });
}
