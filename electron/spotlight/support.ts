import { isKde } from '../platform/linux/kde';

/** Where the effect can be drawn: Windows, and KDE on Wayland, where the helper draws and KWin says where the pointer is. */
export const spotlightSupported = (platform = process.platform, env = process.env): boolean =>
  platform === 'win32' || (platform === 'linux' && env.XDG_SESSION_TYPE === 'wayland' && isKde());
