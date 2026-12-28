/** Installed applications on Windows: what the Start menu lists, and the programs those shortcuts start. */
import fs from 'node:fs';
import path from 'node:path';

export interface StartEntry {
  name: string;
  /** The program the shortcut starts. */
  target: string;
}

const NOT_APPS = /\b(uninstall|readme|release notes|documentation|help|website)\b/i;

export function startMenuDirs(env: Record<string, string | undefined> = process.env): string[] {
  return [env.APPDATA, env.ProgramData]
    .filter((d): d is string => !!d)
    .map((d) => path.join(d, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
}

/** `target` reads where a shortcut leads, and may throw for one it cannot read. */
export function startEntries(target: (shortcut: string) => string, dirs = startMenuDirs()): StartEntry[] {
  const found = new Map<string, string>();
  for (const dir of dirs) {
    let files: string[];
    try {
      files = fs.readdirSync(dir, { recursive: true }) as string[];
    } catch {
      continue;
    }
    for (const file of files.sort()) {
      if (!/\.lnk$/i.test(file)) continue;
      const name = path.basename(file).slice(0, -4);
      // The user's own menu is read first, and wins.
      if (NOT_APPS.test(name) || found.has(name)) continue;
      try {
        const to = target(path.join(dir, file));
        if (/\.exe$/i.test(to)) found.set(name, to);
      } catch { /* a shortcut to something that is not a file */ }
    }
  }
  return [...found].map(([name, to]) => ({ name, target: to })).sort((a, b) => a.name.localeCompare(b.name));
}

/** "C:\…\Code.exe" as "code", which is how the helper names the program in front. */
export const programId = (file: string) => path.win32.basename(file).replace(/\.exe$/i, '').toLowerCase();

/** Program ids to the name the application is listed by. */
export function programNames(entries: StartEntry[]): Map<string, string> {
  const names = new Map<string, string>();
  for (const { name, target } of entries) if (!names.has(programId(target))) names.set(programId(target), name);
  return names;
}
