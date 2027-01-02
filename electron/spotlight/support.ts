import fs from 'node:fs';
import { isKde } from '../platform/linux/kde';

/** Where the effect can be drawn: Windows, macOS, and KDE on Wayland, where the helper draws and KWin says where the pointer is. */
export const spotlightSupported = (platform = process.platform, env = process.env): boolean =>
  platform === 'win32' || platform === 'darwin' || (platform === 'linux' && env.XDG_SESSION_TYPE === 'wayland' && isKde(env, platform));

/** Installed by the package: KWin hands out pictures of the screen only to programs such an entry names. */
export const LENS_ENTRY = '/usr/share/applications/tactile-lens.desktop';

export const magnifySupported = (platform = process.platform, env = process.env, exists: (file: string) => boolean = fs.existsSync): boolean =>
  spotlightSupported(platform, env) && platform !== 'darwin' && (platform === 'win32' || exists(LENS_ENTRY));
