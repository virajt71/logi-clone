/** Runs the native device helper and restarts it if it dies. Without the binary this does nothing. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import type { ConnectedDevice } from '../../shared/devices';
import type { HelperConfig } from './config';

const FIRST_DELAY = 1000;
const MAX_DELAY = 30_000;
/** A run this long counts as healthy, so the next failure is retried quickly again. */
const HEALTHY = 60_000;

/** The installed binary, else the one built in this checkout. LOGI_CLONE_HIDPP_HELPER overrides; "off" disables. */
export function helperPath(appPath: string, env = process.env.LOGI_CLONE_HIDPP_HELPER): string | null {
  if (env === 'off') return null;
  const candidates = env ? [env] : [path.join(appPath, 'hidpp-helper'), path.join(appPath, 'native/hidpp-helper/target/release/hidpp-helper')];
  return candidates.find((p) => existsSync(p)) ?? null;
}

/** Closes a helper's input and waits for it to leave, killing one that does not. */
export function stopChild(child: ChildProcessWithoutNullStreams | null, patience = 3000): Promise<void> {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const kill = setTimeout(() => child.kill('SIGKILL'), patience);
    const gone = () => { clearTimeout(kill); resolve(); };
    child.once('exit', gone);
    child.once('error', gone);
    child.stdin.end();
  });
}

export class DeviceHelper {
  devices: ConnectedDevice[] = [];
  private child: ChildProcessWithoutNullStreams | null = null;
  private config: HelperConfig | null = null;
  private delay = FIRST_DELAY;
  private timer: NodeJS.Timeout | undefined;
  private disposed = false;

  constructor(private readonly command: string | null, private readonly onRing: () => void, private readonly args: string[] = []) {}

  start(): void {
    if (!this.command || this.disposed) return;
    const started = Date.now();
    const child = spawn(this.command, this.args, { stdio: 'pipe' });
    this.child = child;
    createInterface({ input: child.stdout }).on('line', (line) => this.receive(line));
    child.stderr.on('data', (data) => process.stderr.write(`[devices] ${data}`));
    // Writing to a helper that has just died must not take the app with it.
    child.stdin.on('error', () => {});
    const ended = () => {
      if (this.child !== child) return;
      this.child = null;
      this.devices = [];
      if (this.disposed) return;
      if (Date.now() - started >= HEALTHY) this.delay = FIRST_DELAY;
      this.timer = setTimeout(() => this.start(), this.delay);
      this.delay = Math.min(this.delay * 2, MAX_DELAY);
    };
    child.on('error', (e) => { console.warn(`[devices] helper failed: ${e.message}`); ended(); });
    child.on('exit', ended);
    this.send();
  }

  apply(config: HelperConfig): void {
    this.config = config;
    this.send();
  }

  get running(): boolean {
    return this.child !== null;
  }

  /** Performs one action now. False when there is no helper to do it. */
  run(action: string): boolean {
    if (!this.child) return false;
    this.child.stdin.write(`${JSON.stringify({ type: 'run', action })}\n`);
    return true;
  }

  /**
   * Closing its input lets the helper give the mouse back before it exits. Resolves once it is gone;
   * one that does not leave in time is killed.
   */
  dispose(patience = 3000): Promise<void> {
    this.disposed = true;
    clearTimeout(this.timer);
    return stopChild(this.child, patience);
  }

  private send(): void {
    if (this.config) this.child?.stdin.write(`${JSON.stringify({ type: 'config', config: this.config })}\n`);
  }

  private receive(line: string): void {
    let message: { type?: unknown; devices?: unknown };
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message?.type === 'ring') this.onRing();
    else if (message?.type === 'devices' && Array.isArray(message.devices)) this.devices = message.devices as ConnectedDevice[];
  }
}
