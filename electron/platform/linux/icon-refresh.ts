/**
 * KDE's panel keeps the icons it has drawn for as long as it runs, so after an update it goes on showing the old
 * one. The desktop is told its icons changed, as it is when a theme is switched, the first time a new icon runs.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const announce = () => {
  execFileSync('dbus-send', ['--session', '--type=signal', '/KIconLoader', 'org.kde.KIconLoader.iconChanged', 'int32:0'], { timeout: 2000 });
};

/** Call before anything is shown with these icons. `marker` remembers which ones the desktop was told of. */
export function refreshIcons(icons: string[], marker: string, tell: () => void = announce): void {
  try {
    const hash = createHash('sha256');
    for (const file of icons) hash.update(fs.existsSync(file) ? fs.readFileSync(file) : '');
    const now = hash.digest('hex');
    if (fs.existsSync(marker) && fs.readFileSync(marker, 'utf8') === now) return;
    tell();
    fs.mkdirSync(path.dirname(marker), { recursive: true });
    fs.writeFileSync(marker, now);
  } catch (err) {
    console.warn(`[app] the desktop was not told of the new icons: ${(err as Error).message}`);
  }
}
