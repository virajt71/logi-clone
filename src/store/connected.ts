/** The devices the helper sees, for the battery and connection badge on every page. */
import { create } from 'zustand';
import type { ConnectedDevice } from '../../shared/devices';
import type { DeviceId } from '../devices';

export const useConnected = create<{ devices: ConnectedDevice[] }>()(() => ({ devices: [] }));

/** The device of this kind to show: one that can be reached, where there are several. */
export function deviceOf(devices: ConnectedDevice[], id: DeviceId): ConnectedDevice | null {
  const kind = devices.filter((d) => d.kind === id);
  return kind.find((d) => d.online) ?? kind[0] ?? null;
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
