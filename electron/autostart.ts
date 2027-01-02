/** Starts the app when the user signs in, in the background: only the tray icon shows. */
import fs from 'node:fs';
import path from 'node:path';

/** The argument that starts the app without its window. */
export const HIDDEN = '--hidden';

export interface Autostart {
  enabled(): boolean;
  set(on: boolean): void;
}

/** A desktop entry in the user's autostart folder, as freedesktop.org desktops read it. */
export function linuxAutostart(configDir: string, command: string): Autostart {
  const file = path.join(configDir, 'autostart', 'tactile.desktop');
  return {
    enabled: () => {
      try {
        return !/^Hidden=true$/m.test(fs.readFileSync(file, 'utf8'));
      } catch {
        return false;
      }
    },
    set: (on) => {
      if (!on) return fs.rmSync(file, { force: true });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Tactile\nIcon=tactile\nExec=${command} ${HIDDEN}\nTerminal=false\n`);
    }
  };
}

/** The part of Electron's `app` that keeps Windows' list of what starts at sign-in. */
interface LoginItems {
  setLoginItemSettings(settings: { openAtLogin?: boolean; path?: string; args?: string[] }): void;
  getLoginItemSettings(options: { path?: string; args?: string[] }): { openAtLogin: boolean };
}

export function windowsAutostart(login: LoginItems, program: string): Autostart {
  const item = { path: program, args: [HIDDEN] };
  return {
    enabled: () => login.getLoginItemSettings(item).openAtLogin,
    set: (on) => login.setLoginItemSettings({ openAtLogin: on, ...item })
  };
}

/** macOS 13 and later keep the login items themselves; no program or arguments can be named. */
export function macAutostart(login: LoginItems): Autostart {
  return {
    enabled: () => login.getLoginItemSettings({}).openAtLogin,
    set: (on) => login.setLoginItemSettings({ openAtLogin: on })
  };
}

/** On from the first start; what the user chooses afterwards is left alone. */
export function turnOnOnce(autostart: Autostart, marker: string): void {
  if (fs.existsSync(marker)) return;
  autostart.set(true);
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, '');
}
