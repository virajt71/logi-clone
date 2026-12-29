import {
  DEFAULT_SEARCH_TIMEOUT_MS,
  EMPTY_SNAPSHOT,
  type FlowEngine,
  type FlowListener,
  type FlowSnapshot
} from './types';

/** Reproduces the four observed Flow screens: searching, then "not found" after the timeout. */
export class MockFlowEngine implements FlowEngine {
  private snapshot: FlowSnapshot = EMPTY_SNAPSHOT;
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
    this.set({ ...EMPTY_SNAPSHOT, state: 'searching' });
    this.timer = setTimeout(() => this.set({ ...EMPTY_SNAPSHOT, state: 'not-found' }), this.searchTimeoutMs);
  }

  cancelDiscovery(): void {
    this.clearTimer();
    this.set(EMPTY_SNAPSHOT);
  }

  async connect(): Promise<void> {
    throw new Error('No computers are available in the mock engine.');
  }

  confirmPairing(): void {}
  forget(): void {}
  start(): void {}
  setDevices(): void {}
  setScreens(): void {}
  setLayout(): void {}
  arrange(): Promise<string | null> { return Promise.resolve(null); }

  keepArrangement(): void {}

  revertArrangement(): void {}

  setEnabled(on: boolean): void {
    this.set({ ...this.snapshot, enabled: on });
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
