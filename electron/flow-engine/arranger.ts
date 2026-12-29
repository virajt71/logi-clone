/** Changes this computer's monitors, and puts them back unless told to keep the change in time. */
import type { Change, Monitor } from '../../shared/flow/arrange';
import type { MonitorSystem } from './monitors';

/** A little longer than the person is given, so that "Keep" pressed at the last moment still arrives. */
export const REVERT_MS = 17_000;

export class Arranger {
  private before: Change[] | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;

  constructor(private readonly system: MonitorSystem, private readonly patience = REVERT_MS, private readonly onChange: () => void = () => {}) {}

  read(): Promise<Monitor[] | null> {
    return this.system.read();
  }

  /** Resolves to why it was not done, or null. */
  async apply(changes: Change[]): Promise<string | null> {
    if (this.busy || this.before) return 'Another change of the monitors is waiting.';
    this.busy = true;
    try {
      const now = await this.system.read();
      if (!now) return 'This desktop does not let its monitors be moved.';
      // Only monitors that are here, by the names read just now.
      const known = changes.filter((c) => now.some((m) => m.id === c.id));
      if (!known.length || known.length !== changes.length) return 'The monitors have changed. Look again and retry.';
      this.before = now.filter((m) => known.some((c) => c.id === m.id)).map((m) => ({ id: m.id, x: m.x, y: m.y, rot: m.rot }));
      const error = await this.system.write(known);
      if (error) {
        await this.system.write(this.before);
        this.before = null;
        return error;
      }
      this.timer = setTimeout(() => void this.revert(), this.patience);
      this.onChange();
      return null;
    } finally {
      this.busy = false;
    }
  }

  keep(): void {
    clearTimeout(this.timer);
    this.before = null;
  }

  async revert(): Promise<void> {
    clearTimeout(this.timer);
    const before = this.before;
    this.before = null;
    if (!before) return;
    const error = await this.system.write(before);
    if (error) console.warn(`[flow] could not put the monitors back: ${error}`);
    this.onChange();
  }
}

