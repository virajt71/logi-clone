import fs from 'node:fs';
import path from 'node:path';

/** Settings folders used before the app was renamed: named after the package, or after the product. */
const OLD_FOLDERS = ['logi-options-recreation', 'Logi Clone'];
/** What the app keeps there. The rest is cache the browser engine makes again. */
const KEPT = ['device-settings.json', 'flow', 'Local Storage'];

/**
 * Copies the settings, pairings and choices saved under the old name into a new install. Copied rather than
 * moved, so the old version still works if it is put back.
 */
export function carryOver(appData: string, userData: string): void {
  if (KEPT.some((name) => fs.existsSync(path.join(userData, name)))) return;
  const old = OLD_FOLDERS.map((name) => path.join(appData, name))
    .find((dir) => KEPT.some((name) => fs.existsSync(path.join(dir, name))));
  if (!old) return;
  fs.mkdirSync(userData, { recursive: true, mode: 0o700 });
  // Copied aside first: a copy that was cut short must not pass for a finished one.
  const part = path.join(userData, '.carrying-over');
  fs.rmSync(part, { recursive: true, force: true });
  for (const name of KEPT) {
    const from = path.join(old, name);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(part, name), { recursive: true });
  }
  for (const name of fs.readdirSync(part)) fs.renameSync(path.join(part, name), path.join(userData, name));
  fs.rmdirSync(part);
}
