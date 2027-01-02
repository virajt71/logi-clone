/** Installed applications on macOS: the .app bundles in the usual folders, and any Spotlight knows elsewhere. */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AppInfo } from '../../../shared/apps';

const DEPTH = 3;

export const appDirs = (home = os.homedir()) =>
  ['/Applications', '/System/Applications', path.join(home, 'Applications')];

const output = (file: string, args: string[]) => new Promise<string>((resolve, reject) =>
  execFile(file, args, { timeout: 10_000, maxBuffer: 8 * 1024 * 1024 }, (error, out) => (error ? reject(error) : resolve(out))));

export function bundlesUnder(dir: string, depth = DEPTH): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    // An application may be a link, as Safari's is.
    if (e.name.endsWith('.app')) return [full];
    return e.isDirectory() && depth > 1 ? bundlesUnder(full, depth - 1) : [];
  });
}

/** Spotlight also turns up helpers inside bundles, system services and build leftovers. */
export const listable = (bundle: string): boolean =>
  !/\.app\/|\/Library\/|\/node_modules\/|^\/private\//.test(bundle);

export function plistString(xml: string, key: string): string | undefined {
  const found = new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(xml)?.[1];
  return found?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

const infoPlist = (bundle: string) =>
  output('/usr/bin/plutil', ['-convert', 'xml1', '-o', '-', path.join(bundle, 'Contents', 'Info.plist')]);

export async function bundle(file: string, info = infoPlist): Promise<AppInfo> {
  const id = await info(file).then((xml) => plistString(xml, 'CFBundleIdentifier'), () => undefined);
  // The name Finder shows.
  return { name: path.basename(file).replace(/\.app$/i, ''), id, path: file };
}

/** Earlier paths win where two bundles share an id. */
export async function listBundles(files: string[], info = infoPlist): Promise<AppInfo[]> {
  const found = new Map<string, AppInfo>();
  // A few at a time: there are hundreds, and each is a process.
  for (let i = 0; i < files.length; i += 8) {
    for (const app of await Promise.all(files.slice(i, i + 8).map((f) => bundle(f, info)))) {
      const key = app.id?.toLowerCase() ?? app.path!;
      if (!found.has(key)) found.set(key, app);
    }
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function listMacApps(): Promise<AppInfo[]> {
  const usual = [...appDirs().flatMap((d) => bundlesUnder(d)), '/System/Library/CoreServices/Finder.app'];
  const elsewhere = await output('/usr/bin/mdfind', ['kMDItemContentType == "com.apple.application-bundle"'])
    .then((out) => out.split('\n').filter((p) => p && listable(p)), () => []);
  return listBundles([...new Set([...usual, ...elsewhere])]);
}
