import { spotlightSupported } from '../spotlight/support';
import { describe, expect, it } from 'vitest';
import { dpiFor, helperConfig, settingsFor, unavailableActions, unsupported } from './config';

/** What the screen shows on the two controls whose default the mouse does not do by itself. */
const desktops = { gestures: { left: 'desktop_left', right: 'desktop_right', up: 'start_menu', down: 'show_desktop', click: 'task_view' } };
const zoom = { right: 'zoom_in', left: 'zoom_out' };

describe('helperConfig', () => {
  // A reset saves no assignments at all, and the screen goes on showing the defaults.
  it('asks for the defaults the screen shows where nothing is assigned', () => {
    for (const saved of [{}, { pointScroll: {}, buttons: {} }]) {
      expect(helperConfig(saved)).toEqual({ mouse: { buttons: { gesture: desktops }, thumbwheel: zoom }, keyboard: {} });
    }
  });

  it('leaves a control alone when its assignment is what it does anyway', () => {
    const buttons = { back: { action: 'Back' }, shift: { action: 'Shift wheel mode' }, thumbwheel: { action: 'Horizontal scroll' } };
    expect(helperConfig({ buttons }).mouse).toEqual({ buttons: { gesture: desktops } });
  });

  it('leaves a button alone while its custom gestures are empty', () => {
    expect(helperConfig({ buttons: { middle: { action: 'Gestures', preset: 'Custom' } } }).mouse.buttons).toEqual({ gesture: desktops });
  });

  it('gives each custom gesture direction its own keys', () => {
    const gesture = {
      action: 'Gestures', preset: 'Custom', custom: ['Keyboard shortcut', 'Keyboard shortcut', 'Keyboard shortcut', 'Do nothing', 'Copy'],
      customShortcuts: ['Ctrl + T', 'Ctrl + W', null, null, null]
    };
    expect(helperConfig({ buttons: { gesture } }).mouse.buttons).toEqual({
      gesture: { gestures: { left: 'custom:ctrl+t', right: 'custom:ctrl+w', up: 'none', down: 'none', click: 'copy' } }
    });
  });

  it('maps actions, shortcuts and gesture presets', () => {
    const { mouse } = helperConfig({
      buttons: {
        back: { action: 'Copy' },
        forward: { action: 'Keyboard shortcut', shortcut: 'Ctrl + Shift + T' },
        gesture: { action: 'Gestures', preset: 'Zoom / Rotate' },
        shift: { action: 'Gestures' },
        middle: { action: 'Spotlight Effects' },
        thumbwheel: { action: 'Volume up/down' }
      }
    });
    expect(mouse.buttons).toEqual({
      back: { action: 'copy' },
      forward: { action: 'custom:ctrl+shift+t' },
      ...(spotlightSupported() ? { middle: { action: 'spotlight' } } : {}),
      gesture: { gestures: { left: 'rotate_left', right: 'rotate_right', up: 'zoom_in', down: 'zoom_out', click: 'zoom_reset' } }
    });
    expect(mouse.thumbwheel).toEqual({ right: 'volume_up', left: 'volume_down' });
  });

  it('writes pointer and wheel settings only once they are set', () => {
    const pointer = (pointScroll: object) => {
      const { buttons: _, thumbwheel: __, ...rest } = helperConfig({ pointScroll }).mouse;
      return rest;
    };
    expect(pointer({ pointerSpeed: 50 })).toEqual({ dpi: 1000 });
    expect(pointer({ smartShift: false })).toEqual({ smartShift: { mode: 2, threshold: 255 } });
    expect(pointer({ scrollDirection: 'Inverted' })).toEqual({ invertScroll: true });
    expect([dpiFor(0), dpiFor(100), dpiFor(-5)]).toEqual([200, 4000, 200]);
  });

  it('remaps only the keys that differ from what is printed on them', () => {
    const keys = {
      f1: { action: 'Brightness down' }, f2: { action: 'Copy' }, f3: { action: 'Backlight up' }, insert: { action: 'Play/Pause' },
      home: { action: 'Home' }, top1: { action: 'Keyboard shortcut', shortcut: 'Super + E' }, top2: { action: 'Open file' }
    };
    expect(helperConfig({ keys }).keyboard).toEqual({
      keys: { f2: 'copy', f3: 'backlight_up', insert: 'play_pause', top1: 'custom:super+e' }
    });
  });
});

describe('settingsFor', () => {
  const saved = {
    buttons: { back: { action: 'Volume down' } },
    apps: { Brave: { buttons: { back: { action: 'Copy' } }, pointScroll: { pointerSpeed: 80 } } }
  };

  it('gives an application its own buttons and pointer values', () => {
    expect(helperConfig(settingsFor(saved, 'Brave')).mouse).toEqual({ dpi: 2800, buttons: { back: { action: 'copy' }, gesture: desktops }, thumbwheel: zoom });
  });

  it('goes back to global, and to the default speed, elsewhere', () => {
    for (const app of [null, 'Kate']) {
      expect(helperConfig(settingsFor(saved, app)).mouse).toEqual({ dpi: 1000, buttons: { back: { action: 'volume_down' }, gesture: desktops }, thumbwheel: zoom });
    }
  });

  it('uses an application\'s keys in front, and the global ones elsewhere', () => {
    const keyboard = { keys: { f9: { action: 'Copy' } }, apps: { Brave: { keys: { f10: { action: 'Paste' } } } } };
    expect(helperConfig(settingsFor(keyboard, 'Brave')).keyboard).toEqual({ keys: { f10: 'paste' } });
    expect(helperConfig(settingsFor(keyboard, null)).keyboard).toEqual({ keys: { f9: 'copy' } });
  });
});

it('sends the keys to switch off, whichever application is in front', () => {
  const saved = { disabledKeys: ['Insert', 'Super (Meta) key'], apps: { Brave: {} } };
  expect(helperConfig(settingsFor(saved, 'Brave')).keyboard).toEqual({ disabled: ['insert', 'super'] });
  expect(helperConfig({ disabledKeys: [] }).keyboard).toEqual({ disabled: [] });
});

describe('unsupported', () => {
  it('lists an action there is no way to do, on a button, a key and a gesture', () => {
    const buttons = {
      back: { action: 'Dictation' },
      middle: { action: 'Gestures', preset: 'Custom', custom: ['Open file', 'Copy', 'Do nothing', 'Do nothing', 'Do nothing'] }
    };
    expect(unsupported({ buttons, keys: { f1: { action: 'Notifications' } } })).toEqual([
      { control: 'back', action: 'Dictation' },
      { control: 'middle', action: 'Open file' },
      { control: 'f1', action: 'Notifications' }
    ]);
  });

  it('ignores a control left doing what it does anyway', () => {
    const buttons = { back: { action: 'Back' }, thumbwheel: { action: 'Horizontal scroll' }, shift: { action: 'Shift wheel mode' } };
    expect(unsupported({ buttons })).toEqual([]);
  });

  it('lists Spotlight where it cannot be drawn', () => {
    const found = unsupported({ buttons: { back: { action: 'Spotlight Effects' } } });
    expect(found).toEqual(spotlightSupported() ? [] : [{ control: 'back', action: 'Spotlight Effects' }]);
    expect(unavailableActions().includes('Spotlight Effects')).toBe(!spotlightSupported());
  });

  it('names what the pickers offer that cannot be done, and nothing that can', () => {
    const names = unavailableActions();
    expect(names).toContain('Dictation');
    for (const name of ['Copy', 'Gestures', 'Keyboard shortcut', 'Do nothing', 'Horizontal scroll', 'Zoom in/out']) {
      expect(names).not.toContain(name);
    }
  });
});
