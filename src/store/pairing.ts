/** The receivers plugged in and the pairing under way, as the helper reports them. */
import { create } from 'zustand';
import type { Pairing, Receiver } from '../../shared/devices';

export const usePairing = create<{ receivers: Receiver[]; pairing: Pairing | null }>()(() => ({ receivers: [], pairing: null }));

export async function startPairing(receiver: string): Promise<void> {
  usePairing.setState({ pairing: { state: 'searching' } });
  const error = window.deviceBridge
    ? await window.deviceBridge.pair(receiver).catch(() => 'The request could not be sent')
    : 'The device helper is not running';
  if (error) usePairing.setState({ pairing: { state: 'failed', error } });
}

const running = (p: Pairing | null) => p?.state === 'searching' || p?.state === 'found' || p?.state === 'passkey';

/** Stops a pairing under way; with nothing under way it only clears the last outcome. */
export function endPairing(): void {
  if (running(usePairing.getState().pairing)) void window.deviceBridge?.cancelPairing();
  usePairing.setState({ pairing: null });
}

export function receivePairing(pairing: Pairing): void {
  // News of a pairing the screen has already given up on is not wanted.
  if (usePairing.getState().pairing) usePairing.setState({ pairing: pairing.state === 'cancelled' ? null : pairing });
}

const bridge = typeof window === 'undefined' ? undefined : window.deviceBridge;
if (bridge) {
  let told = false;
  bridge.onReceivers((receivers) => {
    told = true;
    usePairing.setState({ receivers });
  });
  void bridge.receivers().then((receivers) => {
    if (!told) usePairing.setState({ receivers });
  });
  bridge.onPairing(receivePairing);
}
