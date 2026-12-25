/** Mouse button data as observed in the original (spec 3.5 and Update 20). */
import { OTHER } from './gestureActions';

export { GESTURE_ACTIONS } from './gestureActions';
export interface Control {
  id: string;
  /** Physical name shown under the action on the device image. */
  name: string;
  defaultAction: string;
  recommended: readonly string[];
  other: readonly string[];
}

const COMMON = ['Keyboard shortcut', 'Spotlight Effects', 'Show Actions Ring'];

function button(id: string, name: string, defaultAction: string, recommended: string[]): Control {
  // Gestures can go on any button; it leads the list when it is not already recommended.
  const other = [...(recommended.includes('Gestures') ? [] : ['Gestures']), ...OTHER];
  return { id, name, defaultAction, recommended, other: other.filter((a) => !recommended.includes(a)) };
}

export const CONTROLS: readonly Control[] = [
  button('middle', 'Wheel button', 'Middle button',
    ['Middle button', 'Shift wheel mode', 'Task view', 'Show/hide desktop', 'Gestures', ...COMMON]),
  button('shift', 'Top button', 'Shift wheel mode',
    ['Shift wheel mode', 'Task view', 'Middle button', 'Gestures', 'Screen capture', 'Print screen', ...COMMON]),
  button('forward', 'Forward button', 'Forward', ['Forward', 'Paste', 'Volume up', 'Redo', ...COMMON]),
  button('back', 'Back button', 'Back', ['Back', 'Copy', 'Volume down', 'Undo', ...COMMON]),
  button('gesture', 'Thumb button', 'Gestures', ['Gestures', ...COMMON]),
  {
    id: 'thumbwheel',
    name: 'Thumb wheel',
    defaultAction: 'Zoom in/out',
    recommended: ['Horizontal scroll', 'Zoom in/out', 'Volume up/down', 'Navigate between tabs', 'Keyboard shortcut'],
    other: ['Brightness up/down', 'Do nothing']
  }
];

export const DIRECTIONS = [
  { label: 'HOLD + MOVE LEFT', glyph: '←' },
  { label: 'HOLD + MOVE RIGHT', glyph: '→' },
  { label: 'HOLD + MOVE UP', glyph: '↑' },
  { label: 'HOLD + MOVE DOWN', glyph: '↓' },
  { label: 'CLICK', glyph: '○' }
] as const;

/** Left, right, up, down, click. */
export const PRESETS: Record<string, readonly string[]> = {
  'Virtual desktops': ['Desktop left', 'Desktop right', 'Start menu', 'Show/hide desktop', 'Task view'],
  'Media controls': ['Previous', 'Next', 'Volume up', 'Volume down', 'Play/Pause'],
  'Windows management': ['Snap left', 'Snap right', 'Maximize window', 'Show/hide desktop', 'Switch application'],
  'App navigation': ['Switch application', 'Switch application', 'Start menu', 'Show/hide desktop', 'Switch application'],
  'Zoom / Rotate': ['Rotate', 'Rotate', 'Zoom in', 'Zoom out', 'Zoom reset'],
  Pan: ['Pan', 'Pan', 'Pan', 'Pan', 'Middle button'],
  'Arrange windows': ['Snap left', 'Snap right', 'Maximize window', 'Minimize window', 'Switch application']
};

/** Sample applications; the recreation does not scan the computer. */
export const APPS = ['Brave Browser', 'Calculator', 'Camera', 'Google Chrome', 'Microsoft Edge', 'Visual Studio Code', 'Zoom'];
