import type { Control } from './buttonsData';
import { GESTURE_ACTIONS } from './gestureActions';

/**
 * Programmable MX Mechanical keys (spec 3.5): F1-F12, volume down and up, four top-right keys and the
 * navigation cluster. The Easy-Switch keys and Delete are not programmable. Some default functions were read from the original (Brightness down, Emojis menu,
 * Previous, Calculator, Home); the others follow the legends printed on this keyboard's F keys.
 */
const key = (id: string, name: string, defaultAction: string): Control => ({
  id,
  name,
  defaultAction,
  recommended: [defaultAction, 'Keyboard shortcut', 'Show Actions Ring'],
  other: GESTURE_ACTIONS.filter((a) => ![defaultAction, 'Keyboard shortcut', 'Show Actions Ring'].includes(a))
});

const F_ROW = [
  'Brightness down', 'Brightness up', 'Backlight down', 'Backlight up', 'Dictation', 'Emojis menu', 'Screenshot area',
  'Mute/Unmute microphone', 'Previous', 'Play/Pause', 'Next', 'Mute/Unmute speaker'
];
const TOP_RIGHT = ['Calculator', 'Screenshot area', 'Context menu', 'Lock'];
const NAV = ['Insert', 'Home', 'Page up', 'End', 'Page down'];

export const KEYS: readonly Control[] = [
  ...F_ROW.map((a, i) => key(`f${i + 1}`, `F${i + 1}`, a)),
  // 'light' is the volume-down key: the Backlighting screen outlines it by the light symbol printed on it.
  key('light', 'Volume down', 'Volume down'),
  key('volume-up', 'Volume up', 'Volume up'),
  ...TOP_RIGHT.map((a, i) => key(`top${i + 1}`, a, a)),
  ...NAV.map((a) => key(a.toLowerCase().replace(' ', '-'), a, a))
];
