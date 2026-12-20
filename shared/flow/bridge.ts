import type { FlowSnapshot } from './types';

/** What the preload script exposes to the renderer as window.flowBridge. */
export interface FlowBridge {
  getSnapshot(): Promise<FlowSnapshot>;
  startDiscovery(): Promise<void>;
  cancelDiscovery(): Promise<void>;
  pair(peerId: string, code: string): Promise<void>;
  onSnapshot(listener: (s: FlowSnapshot) => void): () => void;
}

export const FLOW_CHANNELS = {
  getSnapshot: 'flow:get-snapshot',
  start: 'flow:start',
  cancel: 'flow:cancel',
  pair: 'flow:pair',
  snapshot: 'flow:snapshot'
} as const;
