import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AppInfo } from '../../../shared/apps';

/** Installed applications and their icons, following the freedesktop.org desktop-entry and icon-theme layouts. */
type Env = Record<string, string | undefined>;

const MAX_ICON_BYTES = 512 * 1024;
const MAX_DESKTOP_BYTES = 128 * 1024;

export function dataDirs(env: Env = process.env, home = os.homedir()): string[] {
  const dataHome = env.XDG_DATA_HOME || path.join(home, '.local/share');
  const system = (env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(Boolean);
  return [...new Set([
    dataHome, ...system,
    path.join(dataHome, 'flatpak/exports/share'), '/var/lib/flatpak/exports/share', '/var/lib/snapd/desktop'
  ])];
}

/** null for anything an application menu would not show. */
export function parseDesktop(text: string, desktops: string[]): { name: string; icon: string; windowIds: string[] } | null {
  const entry = new Map<string, string>();
  let inMain = false;
  for (const raw of text.split('\n')) {
    // KDE accepts indented files, so some hand-written entries are.
    const line = raw.trim();
    if (line.startsWith('#')) continue;
    if (line.startsWith('[')) inMain = line === '[Desktop Entry]';
    else if (inMain) {
      const eq = line.indexOf('=');
      if (eq > 0) entry.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim());
    }
  }
  const listed = (key: string) => (entry.get(key) ?? '').split(';').filter(Boolean);
  const only = listed('OnlyShowIn');
  if (entry.get('Type') !== 'Application' || entry.get('NoDisplay') === 'true' || entry.get('Hidden') === 'true') return null;
  if (only.length && !only.some((d) => desktops.includes(d))) return null;
  if (listed('NotShowIn').some((d) => desktops.includes(d))) return null;
  const name = entry.get('Name');
  if (!name) return null;
  const program = path.basename(entry.get('Exec')?.split(' ')[0]?.replaceAll('"', '') ?? '');
  // What this application's windows may call themselves. A launcher like flatpak or env says nothing.
  const windowIds = [entry.get('StartupWMClass') ?? '', ['env', 'flatpak', 'sh', 'bash'].includes(program) ? '' : program].filter(Boolean);
  return { name, icon: entry.get('Icon') ?? '', windowIds };
}

function filesUnder(dir: string): string[] {
  try {
    return (fs.readdirSync(dir, { recursive: true }) as string[]).sort();
  } catch {
    return [];
  }
}

/** The theme chosen in KDE, then everything it inherits, then hicolor. */
export function themeChain(theme: string, iconDirs: string[]): string[] {
  const chain: string[] = [];
  const add = (name: string) => {
    if (!name || chain.includes(name) || name === 'hicolor') return;
    chain.push(name);
    for (const dir of iconDirs) {
      try {
        const inherits = /^Inherits=(.*)$/m.exec(fs.readFileSync(path.join(dir, name, 'index.theme'), 'utf8'));
        if (inherits) { inherits[1]!.split(',').forEach((n) => add(n.trim())); return; }
      } catch { /* not in this directory */ }
    }
  };
  add(theme);
  return [...chain, 'hicolor'];
}

/** Lower is better: vector first, then the raster size closest to 48 px from above. */
function score(file: string): number {
  if (file.endsWith('.svg')) return 0;
  const size = Number(/(?:^|\/)(\d+)(?:x\d+)?(?:\/|$)/.exec(file)?.[1] ?? 0);
  return size >= 48 ? size : 1000 - size;
}

export function iconFinder(theme: string, dirs: string[]): (icon: string) => string | null {
  const iconDirs = dirs.map((d) => path.join(d, 'icons'));
  let index: Map<string, string>[] | null = null;
  const build = () => themeChain(theme, iconDirs).map((name) => {
    const found = new Map<string, string>();
    for (const dir of iconDirs) {
      const root = path.join(dir, name);
      for (const file of filesUnder(root)) {
        if (!/\.(svg|png)$/.test(file) || !/(^|\/)(apps|categories|devices|places)(\/|$)/.test(file)) continue;
        const key = path.basename(file).slice(0, -4);
        const full = path.join(root, file);
        const current = found.get(key);
        if (!current || score(full) < score(current)) found.set(key, full);
      }
    }
    return found;
  });

  return (icon) => {
    if (!icon) return null;
    if (path.isAbsolute(icon)) return fs.existsSync(icon) ? icon : null;
    const name = icon.replace(/\.(svg|png|xpm)$/, '');
    index ??= build();
    for (const theme of index) {
      const file = theme.get(name);
      if (file) return file;
    }
    for (const dir of dirs) {
      for (const ext of ['svg', 'png']) {
        const file = path.join(dir, 'pixmaps', `${name}.${ext}`);
        if (fs.existsSync(file)) return file;
      }
    }
    return null;
  };
}

function dataUrl(file: string | null): string | undefined {
  if (!file || !/\.(svg|png)$/.test(file)) return undefined;
  try {
    if (fs.statSync(file).size > MAX_ICON_BYTES) return undefined;
    const type = file.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
  } catch {
    return undefined;
  }
}

/** The user's own choice wins; a theme set by the global look is only in KDE's defaults file. */
function kdeIconTheme(env: Env, home: string): string {
  const config = env.XDG_CONFIG_HOME || path.join(home, '.config');
  for (const file of ['kdeglobals', 'kdedefaults/kdeglobals']) {
    try {
      const theme = /^\[Icons\][^[]*?^Theme=(.*)$/m.exec(fs.readFileSync(path.join(config, file), 'utf8'))?.[1]?.trim();
      if (theme) return theme;
    } catch { /* try the next one */ }
  }
  return 'hicolor';
}

/** Changes when an application is installed, removed or edited, or another icon theme is chosen. */
function appsStamp(desktops: string[], theme: string, dirs: string[]): string {
  const changed = (file: string) => {
    try {
      return fs.statSync(file).mtimeMs;
    } catch {
      return 0;
    }
  };
  return JSON.stringify([desktops, theme, ...dirs.map((dir) => {
    const root = path.join(dir, 'applications');
    return [
      root, changed(path.join(dir, 'icons/hicolor')), changed(path.join(dir, 'pixmaps')),
      ...filesUnder(root).filter((f) => f.endsWith('.desktop')).map((f) => [f, changed(path.join(root, f))])
    ];
  })]);
}

let lastList: { stamp: string; apps: AppInfo[] } | null = null;

/** Reading the icon theme takes a few hundred milliseconds, so the last list is reused until something changes. */
export function listApps(env: Env = process.env, home = os.homedir(), dirs = dataDirs(env, home)): AppInfo[] {
  const desktops = (env.XDG_CURRENT_DESKTOP ?? '').split(':');
  const theme = kdeIconTheme(env, home);
  const stamp = appsStamp(desktops, theme, dirs);
  if (lastList?.stamp !== stamp) lastList = { stamp, apps: readApps(desktops, theme, dirs) };
  return lastList.apps;
}

function readApps(desktops: string[], theme: string, dirs: string[]): AppInfo[] {
  const seen = new Set<string>();
  const apps = new Map<string, string>();
  for (const dir of dirs) {
    const root = path.join(dir, 'applications');
    for (const file of filesUnder(root)) {
      if (!file.endsWith('.desktop')) continue;
      // An earlier directory overrides a later one, including by hiding an application.
      const id = file.replaceAll('/', '-');
      if (seen.has(id)) continue;
      seen.add(id);
      try {
        const app = parseDesktop(fs.readFileSync(path.join(root, file), 'utf8'), desktops);
        if (app && !apps.has(app.name)) apps.set(app.name, app.icon);
      } catch { /* unreadable entry */ }
    }
  }
  const find = iconFinder(theme, dirs);
  return [...apps].map(([name, icon]) => ({ name, icon: dataUrl(find(icon)) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** A chosen file: a desktop entry, or a program such as an AppImage. */
export function appFromFile(file: string, env: Env = process.env, home = os.homedir()): AppInfo {
  if (file.endsWith('.desktop')) {
    const stats = fs.statSync(file);
    if (!stats.isFile() || stats.size > MAX_DESKTOP_BYTES) {
      throw new Error('Selected desktop entry is not a readable small file');
    }
    const app = parseDesktop(fs.readFileSync(file, 'utf8'), (env.XDG_CURRENT_DESKTOP ?? '').split(':'));
    if (app) return { name: app.name, icon: dataUrl(iconFinder(kdeIconTheme(env, home), dataDirs(env, home))(app.icon)) };
  }
  return { name: path.basename(file).replace(/\.(AppImage|desktop|sh|bin)$/i, '') };
}

/** Window ids (desktop file, window class or program name, lower-cased) to the name the application is listed by. */
export function windowNames(env: Env = process.env, home = os.homedir(), dirs = dataDirs(env, home)): Map<string, string> {
  const desktops = (env.XDG_CURRENT_DESKTOP ?? '').split(':');
  const ids = new Map<string, string>();
  const programs = new Map<string, string>();
  const seen = new Set<string>();
  for (const dir of dirs) {
    const root = path.join(dir, 'applications');
    for (const file of filesUnder(root)) {
      if (!file.endsWith('.desktop')) continue;
      const id = file.replaceAll('/', '-');
      if (seen.has(id)) continue;
      seen.add(id);
      try {
        const app = parseDesktop(fs.readFileSync(path.join(root, file), 'utf8'), desktops);
        if (!app) continue;
        ids.set(path.basename(file, '.desktop').toLowerCase(), app.name);
        for (const id of app.windowIds) if (!programs.has(id.toLowerCase())) programs.set(id.toLowerCase(), app.name);
      } catch { /* unreadable entry */ }
    }
  }
  // A desktop file's own id is the surest match.
  return new Map([...programs, ...ids]);
}
