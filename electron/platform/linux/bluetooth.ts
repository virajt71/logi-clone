/** Opens the system's own Bluetooth manager. Pairing is left to it. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

type Command = [string, ...string[]];

const PLASMA: Command[] = [['systemsettings', 'kcm_bluetooth'], ['kcmshell6', 'kcm_bluetooth'], ['bluedevil-wizard']];
const GNOME: Command[] = [['gnome-control-center', 'bluetooth']];
const OTHER: Command[] = [['blueman-manager']];

/** The managers to try, the desktop's own first. */
export function managers(desktop = process.env.XDG_CURRENT_DESKTOP ?? ''): Command[] {
  const names = desktop.split(':');
  if (names.includes('KDE')) return [...PLASMA, ...OTHER, ...GNOME];
  if (names.includes('GNOME')) return [...GNOME, ...OTHER, ...PLASMA];
  return [...OTHER, ...PLASMA, ...GNOME];
}

function onPath(program: string, dirs: string): boolean {
  return dirs.split(path.delimiter).some((dir) => {
    try {
      fs.accessSync(path.join(dir, program), fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

/** Resolves to why nothing could be opened, else null. */
export function openBluetooth(dirs = process.env.PATH ?? '', desktop?: string): Promise<string | null> {
  const command = managers(desktop).find(([program]) => onPath(program, dirs));
  if (!command) return Promise.resolve('No Bluetooth manager was found on this computer');
  const [program, ...args] = command;
  return new Promise((resolve) => {
    const child = spawn(program, args, { detached: true, stdio: 'ignore' });
    child.once('error', () => resolve('The Bluetooth manager could not be started'));
    child.once('spawn', () => {
      child.unref();
      resolve(null);
    });
  });
}
