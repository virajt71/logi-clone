/** Mouse button data as observed in the original (spec 3.5 and Update 20). */
export type ControlId = 'middle' | 'shift' | 'forward' | 'back' | 'gesture' | 'thumbwheel';

export interface Control {
  id: ControlId;
  /** Physical name shown under the action on the device image. */
  name: string;
  defaultAction: string;
  recommended: readonly string[];
  other: readonly string[];
}

const OTHER = [
  'Action center', 'Add desktop', 'Advanced click', 'Back', 'Brightness down', 'Brightness up', 'Calculator',
  'Change pointer speed', 'Close desktop', 'Close window', 'Copy', 'Cut', 'Desktop left', 'Desktop right', 'Dictation',
  'Do nothing', 'Emoji', 'Emojis menu', 'Forward', 'Input language', 'Lock', 'Maximize window', 'Minimize window',
  'Mute/Unmute speaker', 'New browser tab', 'Next', 'Open application', 'Open file', 'Open folder', 'Open web page',
  'Paste', 'Play/Pause', 'Previous', 'Print screen', 'Redo', 'Right Ctrl', 'Screen capture', 'Screen snip',
  'Set screen brightness', 'Stop', 'Switch application', 'This PC', 'Undo', 'Volume down', 'Volume up',
  'Windows Copilot', 'Zoom in', 'Zoom out'
];

const COMMON = ['Keyboard shortcut', 'Spotlight Effects', 'Show Actions Ring'];

function button(id: ControlId, name: string, defaultAction: string, recommended: string[]): Control {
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

/** Actions offered for one direction of a custom gesture. */
export const GESTURE_ACTIONS: readonly string[] = [
  'Task view', 'Show/hide desktop', 'Screen capture', 'Print screen', 'Switch application', 'Keyboard shortcut',
  'Show Actions Ring', ...OTHER.filter((a) => !['Print screen', 'Screen capture', 'Switch application'].includes(a))
];

/** Sample applications; the recreation does not scan the computer. */
export const APPS = ['Brave Browser', 'Calculator', 'Camera', 'Google Chrome', 'Microsoft Edge', 'Visual Studio Code', 'Zoom'];
