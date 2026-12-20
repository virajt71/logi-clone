import {
  DEFAULT_SEARCH_TIMEOUT_MS,
  type FlowEngine,
  type FlowListener,
  type FlowSnapshot
} from './types';

/** Reproduces the four observed Flow screens: searching, then "not found" after the timeout. */
export class MockFlowEngine implements FlowEngine {
  private snapshot: FlowSnapshot = { state: 'idle', peers: [] };
  private listeners = new Set<FlowListener>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly searchTimeoutMs = DEFAULT_SEARCH_TIMEOUT_MS) {}

  getSnapshot(): FlowSnapshot {
    return this.snapshot;
  }

  subscribe(listener: FlowListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  startDiscovery(): void {
    this.clearTimer();
    this.set({ state: 'searching', peers: [] });
    this.timer = setTimeout(() => this.set({ state: 'not-found', peers: [] }), this.searchTimeoutMs);
  }

  cancelDiscovery(): void {
    this.clearTimer();
    this.set({ state: 'idle', peers: [] });
  }

  async pair(): Promise<void> {
    throw new Error('Pairing is not available in the mock engine.');
  }

  dispose(): void {
    this.clearTimer();
    this.listeners.clear();
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private set(next: FlowSnapshot): void {
    this.snapshot = next;
    this.listeners.forEach((l) => l(next));
  }
}
