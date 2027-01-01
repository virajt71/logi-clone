/** Where the actions on offer differ on macOS. */

/** Actions that open something chosen for the button or key, and what kind of thing. */
export const OPENERS: Record<string, 'app' | 'file' | 'folder' | 'url'> = {
  'Open application': 'app',
  'Open file': 'file',
  'Open folder': 'folder',
  'Open web page': 'url'
};

/** Actions macOS has no way to do, and why. Shown beside them in the pickers. */
export const MAC_UNAVAILABLE: Record<string, string> = {
  'Add desktop': 'macOS has no shortcut that adds a desktop.',
  'Close desktop': 'macOS has no shortcut that closes a desktop.',
  'Change pointer speed': 'Not built on any system yet.',
  Dictation: 'macOS does not let an app start Dictation.',
  Insert: 'Mac applications have no Insert key.',
  Notifications: 'macOS has no shortcut for Notification Centre that an app can send.',
  'Set screen brightness': 'Use Brightness up and down: a fixed level is not built on any system yet.',
  Stop: 'macOS has no Stop media key.'
};

const NEEDS_SETTING = 'The ring cannot hold what this needs yet.';
const NEEDS_WIDGET = 'The ring has no widgets yet.';

/** Actions Ring items that would do nothing on macOS, and why. */
export const RING_UNAVAILABLE_MAC: Record<string, string> = {
  'System Volume': NEEDS_WIDGET,
  Stop: 'macOS has no Stop media key.',
  'Play Sound': NEEDS_SETTING,
  'Open application': NEEDS_SETTING,
  'Open web page': NEEDS_SETTING,
  'Explore AI': 'Not built yet.',
  Clock: NEEDS_WIDGET,
  Date: NEEDS_WIDGET,
  Battery: NEEDS_WIDGET,
  'CPU usage': NEEDS_WIDGET,
  'Keyboard shortcut': NEEDS_SETTING,
  'Run command': NEEDS_SETTING,
  'Switch Profile': 'Not built yet.',
  Folder: 'Not built yet.'
};
