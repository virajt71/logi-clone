import type { Arrangement, FlowSnapshot } from './types';

/** What the preload script exposes to the renderer as window.flowBridge. */
export interface FlowBridge {
  getSnapshot(): Promise<FlowSnapshot>;
  startDiscovery(): Promise<void>;
  cancelDiscovery(): Promise<void>;
  connect(peerId: string): Promise<void>;
  confirmPairing(accept: boolean): Promise<void>;
  forget(peerId: string): Promise<void>;
  setEnabled(on: boolean): Promise<void>;
  setLayout(peerId: string, at: { x: number; y: number }): Promise<void>;
  arrange(plan: Arrangement): Promise<string | null>;
  keepArrangement(): Promise<void>;
  revertArrangement(): Promise<void>;
  onSnapshot(listener: (s: FlowSnapshot) => void): () => void;
}

export const FLOW_CHANNELS = {
  getSnapshot: 'flow:get-snapshot',
  start: 'flow:start',
  cancel: 'flow:cancel',
  connect: 'flow:connect',
  confirmPairing: 'flow:confirm-pairing',
  forget: 'flow:forget',
  setEnabled: 'flow:set-enabled',
  setLayout: 'flow:set-layout',
  arrange: 'flow:arrange',
  keep: 'flow:keep-arrangement',
  revert: 'flow:revert-arrangement',
  snapshot: 'flow:snapshot'
} as const;
