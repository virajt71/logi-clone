/** The flat "Other actions" list (spec 3.5). */
export const OTHER = [
  'Notifications', 'Add desktop', 'Advanced click', 'Back', 'Brightness down', 'Brightness up', 'Calculator',
  'Change pointer speed', 'Close desktop', 'Close window', 'Copy', 'Cut', 'Desktop left', 'Desktop right', 'Dictation',
  'Do nothing', 'Emoji', 'Emojis menu', 'Forward', 'Input language', 'Lock', 'Maximize window', 'Minimize window',
  'Mute/Unmute speaker', 'New browser tab', 'Next', 'Open application', 'Open file', 'Open folder', 'Open web page',
  'Paste', 'Play/Pause', 'Previous', 'Print screen', 'Redo', 'Right Ctrl', 'Screen capture', 'Screenshot area',
  'Set screen brightness', 'Stop', 'Switch application', 'Home folder', 'Undo', 'Volume down', 'Volume up',
  'Zoom in', 'Zoom out'
];

/** Actions offered for one direction of a custom gesture. */
export const GESTURE_ACTIONS: readonly string[] = [
  'Task view', 'Show/hide desktop', 'Screen capture', 'Print screen', 'Switch application', 'Keyboard shortcut',
  // The pointer effect lasts as long as a button is held, which a direction cannot be.
  'Show Actions Ring', ...OTHER.filter((a) => !['Print screen', 'Screen capture', 'Switch application', 'Spotlight Effects'].includes(a))
];
