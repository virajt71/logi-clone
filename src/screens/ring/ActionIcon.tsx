/** Original generic line icons; actions without one show their initial. */
const I = {
  play: 'M7 5l12 7-12 7z', next: 'M6 5l10 7-10 7zM19 5v14', prev: 'M18 5 8 12l10 7zM5 5v14', stop: 'M6 6h12v12H6z',
  up: 'M4 9h4l5-4v14l-5-4H4zM17 12h5m-2.5-2.5v5', down: 'M4 9h4l5-4v14l-5-4H4zM17 12h5', muted: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6m0-6-5 6',
  back: 'M19 12H5m6-6-6 6 6 6', forward: 'M5 12h14m-6-6 6 6-6 6', copy: 'M9 9h11v11H9zM15 5V4H4v11h1', cut: 'M7 7l12 12M19 5 7 17M6 6a2 2 0 1 0 .1 0M6 18a2 2 0 1 0 .1 0',
  paste: 'M8 4h8v3H8zM6 5H4v16h16V5h-2', undo: 'M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10', redo: 'm15 7 5 5-5 5m5-5H9a5 5 0 0 0 0 10',
  keys: 'M3 7h18v11H3zM7 11h.01M11 11h.01M15 11h.01M8 15h8', ring: 'M12 4a8 8 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0',
  gesture: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', mouse: 'M7 9a5 5 0 0 1 10 0v6a5 5 0 0 1-10 0zM12 4v7',
  grid: 'M3 5h8v6H3zM13 5h8v6h-8zM3 13h8v6H3zM13 13h8v6h-8z', screen: 'M3 5h18v12H3zM9 21h6', window: 'M4 5h16v14H4zM4 9h16',
  turn: 'M12 4a8 8 0 1 0 8 8M20 4v5h-5', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 1 0 .1 0', sideways: 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  zoom: 'M10 4a6 6 0 1 0 .1 0M15 15l6 6M7 10h6M10 7v6', sun: 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  mic: 'M9 4h6v9H9zM6 11a6 6 0 0 0 12 0M12 17v4', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  emoji: 'M12 3a9 9 0 1 0 .1 0M8 14c2 3 6 3 8 0M9 9h.01M15 9h.01', note: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h4', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  folder: 'M3 6h6l2 2h10v11H3z', off: 'M12 3a9 9 0 1 0 .1 0M6 6l12 12', menu: 'M5 7h14M5 12h14M5 17h14', clock: 'M12 3a9 9 0 1 0 .1 0M12 7v5l3 3',
  moon: 'M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z', logo: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'
};

const PATHS: Record<string, string> = {
  'Play/Pause': I.play, Next: I.next, 'Next Track': I.next, Previous: I.prev, 'Previous Track': I.prev, Stop: I.stop, 'Play Sound': I.play,
  'Volume up': I.up, 'Volume Up': I.up, 'Volume down': I.down, 'Volume Down': I.down, 'System Volume': I.up, 'Volume up/down': I.up,
  'Toggle Mute': I.muted, 'Mute/Unmute speaker': I.muted, 'Mute/Unmute microphone': I.mic, Dictation: I.mic,
  Back: I.back, Forward: I.forward, Copy: I.copy, Cut: I.cut, Paste: I.paste, Undo: I.undo, Redo: I.redo,
  'Keyboard shortcut': I.keys, 'Show Actions Ring': I.ring, Gestures: I.gesture, 'Middle button': I.mouse, 'Advanced click': I.mouse,
  'Left click': I.mouse, 'Middle click': I.mouse, 'Right click': I.mouse, 'Shift wheel mode': I.turn, 'Task view': I.grid,
  'Show/hide desktop': I.screen, 'Show desktop': I.screen, 'Start menu': I.menu, 'Context menu': I.menu, 'Switch application': I.window,
  'Maximize window': I.window, 'Minimize window': I.window, 'Close window': I.window, 'Snap left': I.back, 'Snap right': I.forward,
  'Desktop left': I.back, 'Desktop right': I.forward, 'Screen capture': I.camera, 'Print screen': I.camera, 'Screenshot area': I.camera,
  Screenshot: I.camera, 'Horizontal scroll': I.sideways, Pan: I.sideways, 'Navigate between tabs': I.window, 'New browser tab': I.window,
  'Zoom in/out': I.zoom, 'Zoom in': I.zoom, 'Zoom out': I.zoom, 'Zoom reset': I.zoom, Rotate: I.turn,
  'Brightness up': I.sun, 'Brightness down': I.sun, 'Brightness up/down': I.sun, 'Backlight up': I.sun, 'Backlight down': I.sun,
  Lock: I.lock, 'Lock Screen': I.lock, Calculator: I.calc, Emoji: I.emoji, 'Emojis menu': I.emoji, 'New Note': I.note, 'Explore AI': I.spark,
  'File Manager': I.folder, Folder: I.folder, 'Home folder': I.folder, 'Do nothing': I.off, 'Logi Clone': I.logo,
  'Spotlight Effects': I.spark, Notifications: I.note, 'Add desktop': I.screen, 'Close desktop': I.screen, 'Change pointer speed': I.mouse,
  'Input language': I.keys, 'Right Ctrl': I.keys, 'Open application': I.window, 'Open file': I.note, 'Open folder': I.folder, 'Open web page': I.window,
  'Set screen brightness': I.sun, 'Run command': I.keys, 'CPU usage': I.grid, Battery: I.grid, 'Switch Profile': I.turn, 'Adapt to App On/Off': I.logo,
  Sleep: I.moon, Clock: I.clock, Date: I.clock, Insert: I.keys, Home: I.keys, 'Page up': I.keys, 'Page down': I.keys, End: I.keys
};

export function ActionIcon({ name }: { name: string }) {
  const d = PATHS[name];
  return d ? (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  ) : <span aria-hidden="true">{name[0]}</span>;
}
