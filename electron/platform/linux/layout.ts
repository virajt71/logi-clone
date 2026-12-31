/** The keyboard layout the computer is set to, as an XKB id such as `de` or `us(intl)`. */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isKde } from './kde';

/** What a command prints, or null when it is missing or fails. */
const output = (file: string, args: string[]) => new Promise<string | null>((resolve) =>
  execFile(file, args, { encoding: 'utf8', timeout: 3000 }, (error, out) => resolve(error ? null : out)));

const xkbId = (layout: string | undefined, variant?: string) => {
  const name = layout?.trim();
  if (!name || !/^[\w-]+$/.test(name)) return null;
  return variant?.trim() ? `${name}(${variant.trim()})` : name;
};

/**
 * KDE: the replies of `getLayout` and `getLayoutsList` as `busctl --json=short` prints them, and kxkbrc,
 * which alone holds the variants, one for each entry of its layout list.
 */
export function kdeLayout(current: string, list: string, kxkbrc: string): string | null {
  try {
    const index = (JSON.parse(current) as { data: [number] }).data[0];
    const layout = (JSON.parse(list) as { data: [string[][]] }).data[0][index]?.[0];
    const entry = (key: string) => new RegExp(`^${key}=(.*)$`, 'm').exec(kxkbrc)?.[1]?.split(',') ?? [];
    // A file that does not list the same layout at that place is not the one in force.
    return xkbId(layout, entry('LayoutList')[index] === layout ? entry('VariantList')[index] : undefined);
  } catch {
    return null;
  }
}

/** GNOME: the value of `mru-sources` or `sources`, such as `[('xkb', 'us+intl'), ('ibus', 'anthy')]`. */
export function gnomeLayout(value: string): string | null {
  // An input method types through a layout: the first real one stands for it.
  const found = /\('xkb', '([^'+]+)(?:\+([^']+))?'\)/.exec(value);
  return found ? xkbId(found[1], found[2]) : null;
}

/** The first layout in what `localectl status` prints. */
export function localectlLayout(status: string): string | null {
  const first = (key: string) => new RegExp(`${key}: *([^\\n]*)`).exec(status)?.[1]?.split(',')[0];
  const layout = first('X11 Layout');
  return layout?.startsWith('(') || layout === 'n/a' ? null : xkbId(layout, first('X11 Variant'));
}

async function fromKde(): Promise<string | null> {
  const call = (method: string) => output('busctl', ['--user', '--json=short', 'call', 'org.kde.keyboard', '/Layouts', 'org.kde.KeyboardLayouts', method]);
  const [current, list] = await Promise.all([call('getLayout'), call('getLayoutsList')]);
  if (!current || !list) return null;
  const config = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return kdeLayout(current, list, await fs.readFile(path.join(config, 'kxkbrc'), 'utf8').catch(() => ''));
}

async function fromGnome(): Promise<string | null> {
  // The first of the most recently used is the one in use; the list is empty until one is switched.
  for (const key of ['mru-sources', 'sources']) {
    const found = gnomeLayout((await output('gsettings', ['get', 'org.gnome.desktop.input-sources', key])) ?? '');
    if (found) return found;
  }
  return null;
}

export async function linuxLayout(env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const desktop = isKde(env) ? await fromKde() : /gnome/i.test(env.XDG_CURRENT_DESKTOP ?? '') ? await fromGnome() : null;
  return desktop ?? localectlLayout((await output('localectl', ['status'])) ?? '');
}
