/** Reading and writing where this computer's monitors are, in the system's own display settings. */
import { execFile } from 'node:child_process';
import { isUpright, type Change, type Monitor, type Rotation } from '../../shared/flow/arrange';

export interface MonitorSystem {
  /** null where the desktop cannot be read or changed. */
  read(): Promise<Monitor[] | null>;
  /** Moves and turns these; resolves to why it could not, or null. */
  write(changes: Change[]): Promise<string | null>;
}

const run = (file: string, args: string[]) => new Promise<{ error: string | null; out: string }>((resolve) =>
  execFile(file, args, { timeout: 15_000, windowsHide: true }, (e, out, err) => resolve({ error: e ? (err.trim().split('\n')[0] || e.message) : null, out })));

// KScreen numbers its rotations so.
const KSCREEN_ROT: Record<number, Rotation> = { 1: 0, 2: 90, 4: 180, 8: 270 };
const KSCREEN_NAME: Record<Rotation, string> = { 0: 'none', 90: 'left', 180: 'inverted', 270: 'right' };

interface KScreenOutput {
  name: string; enabled: boolean; connected: boolean; pos: { x: number; y: number }; scale: number; rotation: number;
  currentModeId: string; modes: { id: string; size: { width: number; height: number } }[]; replicationSource?: number;
}

export function parseKScreen(json: string): Monitor[] | null {
  let outputs: KScreenOutput[];
  try {
    outputs = (JSON.parse(json) as { outputs: KScreenOutput[] }).outputs;
  } catch {
    return null;
  }
  const list = (outputs ?? []).filter((o) => o.enabled && o.connected && !o.replicationSource).flatMap((o) => {
    const size = o.modes?.find((m) => m.id === o.currentModeId)?.size;
    if (!size) return [];
    const rot = KSCREEN_ROT[o.rotation] ?? 0;
    const width = Math.round(size.width / (o.scale || 1)), height = Math.round(size.height / (o.scale || 1));
    return [{
      id: o.name, label: o.name.startsWith('eDP') ? 'Built-in screen' : o.name,
      x: o.pos.x, y: o.pos.y, width: isUpright(rot) ? height : width, height: isUpright(rot) ? width : height, rot
    }];
  });
  return list.length ? list : null;
}

/** Only names the system itself gave reach this, never text from another computer. */
export const kscreenArgs = (changes: Change[]) => changes.flatMap((c) =>
  [`output.${c.id}.rotation.${KSCREEN_NAME[c.rot]}`, `output.${c.id}.position.${c.x},${c.y}`]);

const kde: MonitorSystem = {
  async read() {
    const { error, out } = await run('kscreen-doctor', ['-j']);
    return error ? null : parseKScreen(out);
  },
  async write(changes) {
    return (await run('kscreen-doctor', kscreenArgs(changes))).error;
  }
};

// Windows keeps this behind user32, which PowerShell can reach. NOT TRIED on a real Windows computer yet.
const WINDOWS = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Screens {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DISPLAY_DEVICE {
    public int cb;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString;
    public int StateFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra; public int dmFields;
    public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
    public short dmLogPixels; public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency,
      dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
  }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplayDevices(string device, int index, ref DISPLAY_DEVICE d, int flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplaySettings(string device, int mode, ref DEVMODE m);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int ChangeDisplaySettingsEx(string device, ref DEVMODE m, IntPtr hwnd, int flags, IntPtr param);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int ChangeDisplaySettingsEx(string device, IntPtr m, IntPtr hwnd, int flags, IntPtr param);
}
'@
function Get-Screens {
  for ($i = 0; ; $i++) {
    $d = New-Object Screens+DISPLAY_DEVICE; $d.cb = [Runtime.InteropServices.Marshal]::SizeOf($d)
    if (-not [Screens]::EnumDisplayDevices($null, $i, [ref]$d, 0)) { break }
    if (-not ($d.StateFlags -band 1)) { continue }
    $m = New-Object Screens+DEVMODE; $m.dmSize = [Runtime.InteropServices.Marshal]::SizeOf($m)
    if ([Screens]::EnumDisplaySettings($d.DeviceName, -1, [ref]$m)) { [pscustomobject]@{ name = $d.DeviceName; primary = [bool]($d.StateFlags -band 4); mode = $m } }
  }
}
`;
const WINDOWS_READ = `${WINDOWS}
ConvertTo-Json -Compress @(Get-Screens | ForEach-Object { @{ id = $_.name; primary = $_.primary; x = $_.mode.dmPositionX; y = $_.mode.dmPositionY; width = $_.mode.dmPelsWidth; height = $_.mode.dmPelsHeight; turns = $_.mode.dmDisplayOrientation } })
`;

const windowsWrite = (changes: Change[]) => `${WINDOWS}
$wanted = ConvertFrom-Json '${JSON.stringify(changes.map((c) => ({ id: c.id, x: c.x, y: c.y, turns: c.rot / 90 }))).replace(/'/g, "''")}'
foreach ($s in @(Get-Screens)) {
  $w = $wanted | Where-Object { $_.id -eq $s.name }
  if (-not $w) { continue }
  $m = $s.mode
  if (($w.turns % 2) -ne ($m.dmDisplayOrientation % 2)) { $t = $m.dmPelsWidth; $m.dmPelsWidth = $m.dmPelsHeight; $m.dmPelsHeight = $t }
  $m.dmDisplayOrientation = $w.turns; $m.dmPositionX = $w.x; $m.dmPositionY = $w.y
  $m.dmFields = 0x20 -bor 0x80 -bor 0x80000 -bor 0x100000
  # Registry, without applying until all are set.
  $r = [Screens]::ChangeDisplaySettingsEx($s.name, [ref]$m, [IntPtr]::Zero, 0x01 -bor 0x10000000, [IntPtr]::Zero)
  if ($r -ne 0) { throw "Windows refused the change to $($s.name) ($r)" }
}
$r = [Screens]::ChangeDisplaySettingsEx($null, [IntPtr]::Zero, [IntPtr]::Zero, 0, [IntPtr]::Zero)
if ($r -ne 0) { throw "Windows did not apply the change ($r)" }
`;

const powershell = (script: string) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]);

export function parseWindows(json: string): Monitor[] | null {
  let found: { id: string; primary: boolean; x: number; y: number; width: number; height: number; turns: number }[];
  try {
    found = JSON.parse(json) as typeof found;
  } catch {
    return null;
  }
  const list = (Array.isArray(found) ? found : []).map((s, i) => ({
    id: s.id, label: `Display ${i + 1}`, x: s.x, y: s.y, width: s.width, height: s.height,
    rot: ((s.turns % 4) * 90) as Rotation, ...(s.primary ? { primary: true } : {})
  }));
  return list.length ? list : null;
}

const windows: MonitorSystem = {
  async read() {
    const { error, out } = await powershell(WINDOWS_READ);
    return error ? null : parseWindows(out);
  },
  async write(changes) {
    return (await powershell(windowsWrite(changes))).error;
  }
};

const none: MonitorSystem = { read: async () => null, write: async () => 'This desktop does not let its monitors be moved.' };

export const monitorSystem = (platform = process.platform, desktop = process.env.XDG_CURRENT_DESKTOP ?? ''): MonitorSystem =>
  platform === 'win32' ? windows : platform === 'linux' && /kde/i.test(desktop) ? kde : none;
