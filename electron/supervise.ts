/** Keeps a child program running: restarted with a growing delay, and given up on when it is not installed. */
import type { ChildProcess } from 'node:child_process';

export class Backoff {
  private delay: number;

  constructor(private readonly first = 1000, private readonly max = 30_000, private readonly healthyAfter = 60_000) {
    this.delay = first;
  }

  /** How long to wait after a run that lasted `ranFor` ms. */
  next(ranFor: number): number {
    if (ranFor >= this.healthyAfter) this.reset();
    const now = this.delay;
    this.delay = Math.min(now * 2, this.max);
    return now;
  }

  reset(): void {
    this.delay = this.first;
  }
}

export interface Supervised {
  stop(): void;
}

export interface SuperviseOptions {
  /** The program is not installed: trying again would not help. */
  onMissing(): void;
  /** It ended and will be started again. */
  onDown?(): void;
  backoff?: Backoff;
}

/** `start` spawns the program and wires up what it says; it is called again each time the program ends. */
export function supervise(start: () => ChildProcess, { onMissing, onDown, backoff = new Backoff() }: SuperviseOptions): Supervised {
  let child: ChildProcess | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const run = () => {
    const started = Date.now();
    const spawned = start();
    child = spawned;
    const ended = (error?: NodeJS.ErrnoException) => {
      if (stopped || child !== spawned) return;
      child = null;
      if (error?.code === 'ENOENT') return onMissing();
      onDown?.();
      timer = setTimeout(run, backoff.next(Date.now() - started));
    };
    spawned.on('error', ended);
    spawned.on('exit', () => ended());
  };
  run();

  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
      child?.kill();
      child = null;
    }
  };
}
