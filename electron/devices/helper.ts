/** Runs the native device helper and restarts it if it dies. Without the binary this does nothing. */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import type { Problem } from '../../shared/health';
import type { BacklightPatch, KeyboardOption, ConnectedDevice, Pairing, Receiver } from '../../shared/devices';
import { Backoff } from '../supervise';
import type { HelperConfig } from './config';

/** How long a change may take before it counts as failed. */
const ANSWER = 10_000;
/** What the helper says it speaks in its first line. */
const PROTOCOL = 1;
/** This many short runs in a row are worth telling the person about. */
const QUICK_FAILURES = 3;

/** With `HIDPP_DEBUG` set, says how long after the app was launched something happened. */
function timing(what: string): void {
  if (process.env.HIDPP_DEBUG) console.log(`[timing] ${Math.round(process.uptime() * 1000)}ms app: ${what}`);
}

/** The installed binary, else the one built in this checkout. LOGI_CLONE_HIDPP_HELPER overrides; "off" disables. */
export function helperPath(appPath: string, env = process.env.LOGI_CLONE_HIDPP_HELPER): string | null {
  if (env === 'off') return null;
  const name = process.platform === 'win32' ? 'hidpp-helper.exe' : 'hidpp-helper';
  // A packaged app is an archive, which cannot run a program; the installer puts the helper beside it.
  const installed = appPath.endsWith('.asar') ? path.dirname(appPath) : appPath;
  const candidates = env ? [env] : [path.join(installed, name), path.join(appPath, 'native/hidpp-helper/target/release', name)];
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
  /** Told whenever the helper reports the devices anew. */
  onDevices: (devices: ConnectedDevice[]) => void = () => {};
  receivers: Receiver[] = [];
  onReceivers: (receivers: Receiver[]) => void = () => {};
  onPairing: (pairing: Pairing) => void = () => {};
  /** The program in front, where the helper is what can tell (Windows). */
  onFocus: (ids: string[]) => void = () => {};
  /** A control with the pointer effect was pressed or let go. */
  onSpotlight: (down: boolean) => void = () => {};
  /** A problem the helper has or no longer has (null). */
  onProblem: (id: string, problem: Problem | null) => void = () => {};
  private pairing = false;
  private greeted = false;
  private readonly raised = new Set<string>();
  private failures = 0;
  private healthy: NodeJS.Timeout | undefined;
  private child: ChildProcessWithoutNullStreams | null = null;
  private asked = 0;
  private readonly waiting = new Map<number, (error: string | null, moved?: unknown) => void>();
  private config: HelperConfig | null = null;
  private readonly backoff = new Backoff();
  private timer: NodeJS.Timeout | undefined;
  private disposed = false;

  constructor(private readonly command: string | null, private readonly onRing: (source: string | null) => void, private readonly args: string[] = []) {}

  start(): void {
    if (!this.command || this.disposed) return;
    const started = Date.now();
    const child = spawn(this.command, this.args, { stdio: 'pipe' });
    this.child = child;
    this.greeted = false;
    clearTimeout(this.healthy);
    this.healthy = setTimeout(() => { this.failures = 0; this.problem('helper-down', null); }, 60_000);
    this.healthy.unref();
    timing('helper spawned');
    createInterface({ input: child.stdout }).on('line', (line) => this.receive(line));
    child.stderr.on('data', (data) => process.stderr.write(`[devices] ${data}`));
    // Writing to a helper that has just died must not take the app with it.
    child.stdin.on('error', () => {});
    const ended = () => {
      if (this.child !== child) return;
      this.child = null;
      this.devices = [];
      this.receivers = [];
      // Its release can no longer arrive.
      this.onSpotlight(false);
      clearTimeout(this.healthy);
      for (const id of [...this.raised]) if (id !== 'helper-down') this.problem(id, null);
      if (!this.disposed && Date.now() - started < 60_000 && ++this.failures >= QUICK_FAILURES) {
        this.problem('helper-down', { id: 'helper-down', area: 'devices', message: 'The device helper keeps stopping.' });
      }
      for (const answer of [...this.waiting.values()]) answer('The device helper stopped');
      if (this.disposed) return;
      this.onDevices(this.devices);
      this.onReceivers(this.receivers);
      if (this.pairing) {
        this.pairing = false;
        this.onPairing({ state: 'failed', error: 'The device helper stopped' });
      }
      this.timer = setTimeout(() => this.start(), this.backoff.next(Date.now() - started));
    };
    child.on('error', (e) => { console.warn(`[devices] helper failed: ${e.message}`); ended(); });
    child.on('exit', ended);
    this.send();
  }

  /** Ends the helper; a new one starts shortly and writes every setting again. */
  restart(): void {
    this.backoff.reset();
    void stopChild(this.child);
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
    return this.request({ type: 'run', action });
  }

  /** Resolves to why it failed, or null once the keyboard reports the change. */
  setBacklight(patch: BacklightPatch): Promise<string | null> {
    return this.ask({ type: 'backlight', patch });
  }

  /** `keys` by the helper's ids. Resolves like `setBacklight`. */
  setDisabledKeys(keys: string[]): Promise<string | null> {
    return this.ask({ type: 'disabled-keys', keys });
  }

  /** Standard F keys or the OS layout. Resolves like `setBacklight`. */
  setKeyboardOption(option: KeyboardOption): Promise<string | null> {
    return this.ask({ type: 'keyboard-option', ...option });
  }

  /** Unpairs a device from its receiver. Resolves like `setBacklight`. */
  removeDevice(unit: string): Promise<string | null> {
    return this.ask({ type: 'remove', unit }, 'The receiver did not answer');
  }

  /** Opens pairing on a receiver; `onPairing` tells how it goes. False when there is no helper. */
  pair(receiver: string): boolean {
    this.pairing = this.request({ type: 'pair', receiver });
    return this.pairing;
  }

  cancelPairing(): void {
    this.pairing = false;
    this.request({ type: 'pair-cancel' });
  }

  /** Looks for devices again soon, for one connected by other means. */
  rescan(): void {
    this.request({ type: 'rescan' });
  }

  /** Writes these to a mouse and reads them back. Resolves like `setBacklight`. */
  resetMouse(unit: string, defaults: { dpi: number; smartShift: { mode: number; threshold: number } }): Promise<string | null> {
    return this.ask({ type: 'reset-mouse', unit, ...defaults }, 'The mouse did not answer');
  }

  /**
   * Sends devices to other Easy-Switch hosts of theirs (from 0), in the order given. Says which left, and
   * why it stopped if it did.
   */
  async switchHosts(moves: { unit: string; host: number }[]): Promise<{ error: string | null; moved: string[] }> {
    let moved: string[] = [];
    const error = await this.ask({ type: 'switch-host', moves }, 'The devices did not answer', (answer) => {
      if (Array.isArray(answer)) moved = answer.filter((u): u is string => typeof u === 'string');
    });
    return { error, moved };
  }

  /** Puts the cursor somewhere: fractions of the whole desktop on Linux, physical pixels on Windows. */
  placePointer(x: number, y: number): Promise<string | null> {
    return this.ask({ type: 'warp', x, y }, 'The pointer could not be placed');
  }

  refresh(hosts = false): void {
    this.request({ type: 'refresh', hosts });
  }

  private ask(message: object, silent = 'The keyboard did not answer', also?: (moved: unknown) => void): Promise<string | null> {
    const id = ++this.asked;
    if (!this.request({ ...message, id })) return Promise.resolve('The device helper is not running');
    return new Promise((resolve) => {
      const late = setTimeout(() => this.waiting.get(id)?.(silent), ANSWER);
      this.waiting.set(id, (error, moved) => {
        also?.(moved);
        clearTimeout(late);
        this.waiting.delete(id);
        resolve(error);
      });
    });
  }

  private request(message: object): boolean {
    if (!this.child || !this.child.stdin.writable || this.child.stdin.destroyed) return false;
    try {
      this.child.stdin.write(`${JSON.stringify(message)}\n`);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Closing its input lets the helper give the mouse back before it exits. Resolves once it is gone;
   * one that does not leave in time is killed.
   */
  dispose(patience = 3000): Promise<void> {
    this.disposed = true;
    clearTimeout(this.timer);
    clearTimeout(this.healthy);
    return stopChild(this.child, patience);
  }

  private problem(id: string, problem: Problem | null): void {
    if (problem) this.raised.add(id);
    else this.raised.delete(id);
    this.onProblem(id, problem);
  }

  private greet(protocol: unknown): void {
    this.greeted = true;
    this.problem('helper-version', protocol === PROTOCOL ? null
      : { id: 'helper-version', area: 'devices', message: 'Rebuild the device helper: it does not match this version of the app.' });
  }

  private send(): void {
    if (!this.config || !this.child || !this.child.stdin.writable || this.child.stdin.destroyed) return;
    try {
      this.child.stdin.write(`${JSON.stringify({ type: 'config', config: this.config })}\n`);
      timing('config sent');
    } catch { /* exit handler restarts */ }
  }

  private receive(line: string): void {
    let message: { moved?: unknown; type?: unknown; receivers?: unknown; pairing?: Pairing; devices?: unknown; id?: unknown; error?: unknown; source?: unknown; ids?: unknown; down?: unknown; protocol?: unknown; area?: unknown; message?: unknown };
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message?.type === 'hello') return this.greet(message.protocol);
    // A helper from before it greeted is another version too.
    if (!this.greeted) this.greet(undefined);
    if (message?.type === 'problem' && typeof message.id === 'string' && typeof message.message === 'string') {
      this.problem(message.id, { id: message.id, area: message.area as Problem['area'], message: message.message });
    }
    else if (message?.type === 'problem-cleared' && typeof message.id === 'string') this.problem(message.id, null);
    else if (message?.type === 'ring') this.onRing(typeof message.source === 'string' ? message.source : null);
    else if (message?.type === 'spotlight') this.onSpotlight(message.down === true);
    else if (message?.type === 'focus' && Array.isArray(message.ids)) {
      this.onFocus(message.ids.filter((i): i is string => typeof i === 'string'));
    }
    else if ((message?.type === 'backlight' || message?.type === 'disabled-keys' || message?.type === 'keyboard-option' || message?.type === 'remove' || message?.type === 'reset-mouse' || message?.type === 'switch-host' || message?.type === 'warp') && typeof message.id === 'number') {
      this.waiting.get(message.id)?.(typeof message.error === 'string' ? message.error : null, message.moved);
    }
    else if (message?.type === 'receivers' && Array.isArray(message.receivers)) {
      this.receivers = message.receivers as Receiver[];
      this.onReceivers(this.receivers);
    }
    else if (message?.type === 'pairing' && message.pairing) {
      this.pairing = ['searching', 'found', 'passkey'].includes(message.pairing.state);
      this.onPairing(message.pairing);
    }
    else if (message?.type === 'devices' && Array.isArray(message.devices)) {
      this.devices = message.devices as ConnectedDevice[];
      timing(`devices: ${this.devices.map((d) => d.name).join(', ') || 'none'}`);
      this.onDevices(this.devices);
    }
  }
}
