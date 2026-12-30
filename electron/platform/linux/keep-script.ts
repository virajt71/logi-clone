/** KWin forgets our scripts when it restarts, and says nothing. So it is asked now and then. */
import { qdbusAsync } from './kde';

const EVERY = 30_000;
/** Unanswered this many times in a row, two minutes, it is worth telling. */
const PATIENCE = 4;

export interface KeepOptions {
  /** Whether the script is meant to be loaded just now. */
  wanted(): boolean;
  load(): Promise<unknown>;
  unreachable?(): void;
  back?(): void;
  ask?(name: string): Promise<string>;
}

const loaded = (name: string) => qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.isScriptLoaded', name);

/** Returns how to stop. */
export function keepScript(name: string, { wanted, load, unreachable, back, ask = loaded }: KeepOptions): () => void {
  let failures = 0;
  let busy = false;
  let stopped = false;
  const check = async () => {
    if (busy || !wanted()) return;
    busy = true;
    try {
      const answer = await ask(name);
      if (failures >= PATIENCE) back?.();
      failures = 0;
      if (answer === 'false' && !stopped && wanted()) await load();
    } catch {
      if (++failures === PATIENCE) unreachable?.();
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void check(), EVERY);
  timer.unref?.();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
