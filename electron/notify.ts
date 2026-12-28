/** The notices the Settings pop-up offers: low battery, the lock keys and the microphone. */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { ConnectedDevice } from '../shared/devices';
import type { NotifyConfig, NotifyText } from '../shared/notify';

/** At or below this percentage a battery is low; it is told again only after rising clearly above it. */
const LOW = 20;
const CLEAR = 25;
const EVERY = 1000;

/** What is on or off; null where this system does not say. */
export interface Switches { caps: boolean | null; num: boolean | null; scroll: boolean | null; mic: boolean | null }

const UNKNOWN: Switches = { caps: null, num: null, scroll: null, mic: null };
const TOLD: Record<keyof Switches, [on: keyof NotifyText, off: keyof NotifyText]> = {
  caps: ['capsOn', 'capsOff'], num: ['numOn', 'numOff'], scroll: ['scrollOn', 'scrollOff'], mic: ['micMuted', 'micOn']
};

/** The notices for what changed between two readings. A first reading tells nothing. */
export function changes(before: Switches, after: Switches, config: NotifyConfig): string[] {
  return (Object.keys(TOLD) as (keyof Switches)[]).flatMap((key) => {
    const wanted = key === 'mic' ? config.micMute : config.lockKeys;
    if (!wanted || before[key] === null || after[key] === null || before[key] === after[key]) return [];
    return [config.text[TOLD[key][after[key] ? 0 : 1]]];
  });
}

/** Which devices have just run low. `told` holds those already mentioned, and is kept up to date. */
export function runningLow(devices: ConnectedDevice[], told: Set<string>): { name: string; charge: string }[] {
  return devices.flatMap((d) => {
    const battery = d.battery;
    if (!d.online || !battery) return [];
    const { percentage, level, status } = battery;
    const charging = /charging|recharging|full/.test(status) && status !== 'discharging';
    const low = !charging && (percentage !== null ? percentage <= LOW : level === 'low' || level === 'critical');
    if (!low) {
      if (charging || (percentage !== null ? percentage > CLEAR : true)) told.delete(d.kind);
      return [];
    }
    if (told.has(d.kind)) return [];
    told.add(d.kind);
    return [{ name: d.name, charge: percentage !== null ? `${percentage}%` : '' }];
  });
}

const LEDS = '/sys/class/leds';

function led(kind: string): boolean | null {
  try {
    const lights = readdirSync(LEDS).filter((n) => n.endsWith(`::${kind}`));
    if (!lights.length) return null;
    return lights.some((n) => Number(readFileSync(path.join(LEDS, n, 'brightness'), 'utf8')) > 0);
  } catch {
    return null;
  }
}

const output = (command: string, args: string[]) => new Promise<string | null>((done) => {
  execFile(command, args, { timeout: 800, env: { ...process.env, LC_ALL: 'C' } }, (error, out) => done(error ? null : out));
});

/** PipeWire's own tool first, else PulseAudio's. */
async function micMuted(): Promise<boolean | null> {
  const wireplumber = await output('wpctl', ['get-volume', '@DEFAULT_AUDIO_SOURCE@']);
  if (wireplumber !== null) return wireplumber.includes('[MUTED]');
  const pulse = await output('pactl', ['get-source-mute', '@DEFAULT_SOURCE@']);
  return pulse === null ? null : pulse.includes('yes');
}

/** Windows says neither to Node, so one PowerShell stays open and prints "caps num scroll mic" as 0, 1 or -. */
const WINDOWS_WATCH = `
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IVolume { int a(); int b(); int c(); int d(); int e(); int f(); int g(); int h(); int i(); int j(); int k(); int l(); int GetMute(out bool muted); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IDevice { int Activate(ref Guid id, int context, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IDevices { int a(); int GetDefaultAudioEndpoint(int flow, int role, out IDevice device); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] public class Enumerator { }
public static class Watch {
  [DllImport("user32.dll")] static extern short GetKeyState(int key);
  static string Key(int key) { GetKeyState(0); return (GetKeyState(key) & 1) != 0 ? "1" : "0"; }
  static string Mic() {
    try {
      IDevice device; ((IDevices)new Enumerator()).GetDefaultAudioEndpoint(1, 0, out device);
      Guid id = typeof(IVolume).GUID; object volume; device.Activate(ref id, 23, IntPtr.Zero, out volume);
      bool muted; ((IVolume)volume).GetMute(out muted); return muted ? "1" : "0";
    } catch { return "-"; }
  }
  public static string Read() { return Key(0x14) + " " + Key(0x90) + " " + Key(0x91) + " " + Mic(); }
}
'@
while ($true) { [Watch]::Read(); Start-Sleep -Milliseconds 700 }
`;

export function parseSwitches(line: string): Switches {
  const [caps, num, scroll, mic] = line.trim().split(' ').map((v) => (v === '1' ? true : v === '0' ? false : null));
  return { caps: caps ?? null, num: num ?? null, scroll: scroll ?? null, mic: mic ?? null };
}

export class Notifier {
  private config: NotifyConfig | null = null;
  private devices: ConnectedDevice[] = [];
  private last = UNKNOWN;
  private readonly low = new Set<string>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private watcher: ChildProcess | null = null;
  private reading = false;

  constructor(private readonly show: (text: string) => void, private readonly platform: NodeJS.Platform = process.platform) {}

  apply(config: NotifyConfig): void {
    this.config = config;
    this.battery();
    if (config.lockKeys || config.micMute) this.start();
    else this.stop();
  }

  update(devices: ConnectedDevice[]): void {
    this.devices = devices;
    this.battery();
  }

  dispose(): void {
    this.stop();
  }

  private battery(): void {
    const config = this.config;
    if (!config?.lowBattery) return;
    for (const { name, charge } of runningLow(this.devices, this.low)) {
      this.show(config.text.lowBattery.replace('{name}', name).replace('{charge}', charge).trim());
    }
  }

  private seen(now: Switches): void {
    if (this.config) for (const text of changes(this.last, now, this.config)) this.show(text);
    this.last = now;
  }

  private start(): void {
    if (this.platform === 'linux' && !this.timer) {
      this.timer = setInterval(() => void this.read(), EVERY);
      void this.read();
    } else if (this.platform === 'win32' && !this.watcher) {
      const script = Buffer.from(WINDOWS_WATCH, 'utf16le').toString('base64');
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', script], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      child.on('error', (e) => console.warn(`[notify] cannot watch the keys and microphone: ${e.message}`));
      child.stdout?.on('data', (chunk: Buffer) => {
        for (const line of chunk.toString().split('\n')) if (line.trim()) this.seen(parseSwitches(line));
      });
      this.watcher = child;
    }
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.watcher?.kill();
    this.watcher = null;
    this.last = UNKNOWN;
  }

  private async read(): Promise<void> {
    // A slow sound server must not stack readings up.
    if (this.reading) return;
    this.reading = true;
    const mic = this.config?.micMute ? await micMuted() : null;
    this.reading = false;
    if (this.timer) this.seen({ caps: led('capslock'), num: led('numlock'), scroll: led('scrolllock'), mic });
  }
}
