/** Actions Ring plugins and actions (spec 3.8). What they do is in electron/ring/run.ts. */
export interface Category { name: string; actions: readonly string[] }
export interface Plugin { id: string; badge: string; name: string; title: string; categories: Category[] }

/**
 * MEDIA & VOLUME and the Actions Ring categories are as observed. The original's lists for the other
 * categories were not recorded, so those hold sample entries.
 */
export const PLUGINS: readonly Plugin[] = [
  {
    id: 'system', badge: 'OS', name: 'System', title: 'System Actions',
    categories: [
      { name: 'MEDIA & VOLUME', actions: ['System Volume', 'Toggle Mute', 'Volume Up', 'Volume Down', 'Play/Pause', 'Next Track', 'Previous Track', 'Stop', 'Play Sound'] },
      { name: 'OPEN', actions: ['File Manager', 'Logi Clone', 'Open application', 'Open web page'] },
      { name: 'NAVIGATION', actions: ['Desktop left', 'Desktop right', 'Task view', 'Show desktop'] },
      { name: 'UTILITIES', actions: ['New Note', 'Screenshot', 'Emoji', 'Calculator', 'Explore AI'] },
      { name: 'SYSTEM', actions: ['Lock Screen', 'Sleep'] },
      { name: 'MOUSE', actions: ['Left click', 'Middle click', 'Right click'] },
      { name: 'KEYBOARD', actions: ['Copy', 'Cut', 'Paste', 'Undo', 'Redo'] },
      { name: 'DATE AND TIME', actions: ['Clock', 'Date'] },
      { name: 'WIDGETS', actions: ['Battery', 'CPU usage'] },
      { name: 'ADVANCED', actions: ['Keyboard shortcut', 'Run command'] }
    ]
  },
  {
    id: 'ring', badge: '◌', name: 'Actions Ring', title: 'Actions Ring',
    categories: [
      { name: 'DEVICE NAVIGATION', actions: ['Switch Profile'] },
      { name: 'FOLDERS', actions: ['Folder'] },
      { name: 'ADAPT TO APP', actions: ['Adapt to App On/Off'] }
    ]
  }
];

/** Clockwise from the top: what the default ring holds, and what a new or restored ring starts with. */
export const DEFAULT_SLOTS: readonly (string | null)[] =
  ['Play/Pause', 'Screenshot', 'Emoji', 'Calculator', 'Lock Screen', 'Toggle Mute', 'Copy', 'File Manager'];

export const SLOT_COUNT = 8;
