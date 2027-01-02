import { spotlightSupported } from '../spotlight/support';
import { describe, expect, it, afterAll, vi } from 'vitest';
import { dpiFor, helperConfig, settingsFor, unavailableActions, unsupported } from './config';

// These are about the mapping Linux and Windows share; macOS differs and has tests of its own.
// Pinned before the imports, as the table of actions is made when the module loads.
const here = vi.hoisted(() => {
  const was = process.platform;
  Object.defineProperty(process, 'platform', { value: 'linux' });
  return was;
});
afterAll(() => { Object.defineProperty(process, 'platform', { value: here }); });

/** What the screen shows on the two controls whose default the mouse does not do by itself. */
const desktops = { gestures: { left: 'desktop_left', right: 'desktop_right', up: 'start_menu', down: 'show_desktop', click: 'task_view' } };
const zoom = { right: 'zoom_in', left: 'zoom_out' };
// What the wheels are sent when nothing is set.
const wheels = { thumbSpeed: 50, scroll: { speed: 50, acceleration: true, smooth: true }, smartShift: { mode: 2, threshold: 11 } };

describe('helperConfig', () => {
  // A reset saves no assignments at all, and the screen goes on showing the defaults.
  it('asks for the defaults the screen shows where nothing is assigned', () => {
    for (const saved of [{}, { pointScroll: {}, buttons: {} }]) {
      expect(helperConfig(saved)).toEqual({ mouse: { buttons: { gesture: desktops }, thumbwheel: zoom, ...wheels }, keyboard: {} });
    }
  });

  it('leaves a control alone when its assignment is what it does anyway', () => {
    const buttons = { back: { action: 'Back' }, shift: { action: 'Shift wheel mode' }, thumbwheel: { action: 'Horizontal scroll' } };
    expect(helperConfig({ buttons }).mouse).toEqual({ buttons: { gesture: desktops }, ...wheels });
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

  it('writes the pointer speed only once it is set, and the wheel settings always', () => {
    const pointer = (pointScroll: object) => {
      const { buttons: _, thumbwheel: __, thumbSpeed: ___, scroll: ____, ...rest } = helperConfig({ pointScroll }).mouse;
      return rest;
    };
    const smartShift = { mode: 2, threshold: 11 };
    expect(pointer({})).toEqual({ smartShift });
    expect(pointer({ pointerSpeed: 50 })).toEqual({ dpi: 1000, smartShift });
    expect(pointer({ smartShift: false })).toEqual({ smartShift: { mode: 2, threshold: 255 } });
    expect(pointer({ scrollDirection: 'Inverted' })).toEqual({ smartShift, invertScroll: true });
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

describe('the wheels', () => {
  const sent = (pointScroll: object) => helperConfig({ pointScroll }).mouse;

  it('starts with momentum: acceleration on, the middle speed, and a wheel that frees itself with a light flick', () => {
    expect(sent({}).scroll).toEqual({ speed: 50, acceleration: true, smooth: true });
    expect(sent({}).smartShift).toEqual({ mode: 2, threshold: 11 });
  });

  it('leaves the main wheel alone once nothing is to be done to it', () => {
    expect(sent({ acceleration: false }).scroll).toBeUndefined();
    expect(sent({ acceleration: false, wheelSpeed: 80 }).scroll).toEqual({ speed: 80, acceleration: false, smooth: true });
    expect(sent({ acceleration: false, smoothScrolling: false }).scroll).toEqual({ speed: 50, acceleration: false, smooth: false });
  });

  it('sends the thumb wheel speed, for scrolling sideways and for its actions', () => {
    expect(sent({ thumbSpeed: 90 }).thumbSpeed).toBe(90);
    expect(helperConfig({ pointScroll: { thumbSpeed: 20 }, buttons: { thumbwheel: { action: 'Horizontal scroll' } } }).mouse)
      .toMatchObject({ thumbSpeed: 20 });
  });

  it('goes back to the default speed in an application that does not set its own', () => {
    const saved = { apps: { Brave: { pointScroll: { wheelSpeed: 90, thumbSpeed: 80 } } } };
    expect(helperConfig(settingsFor(saved, 'Brave')).mouse).toMatchObject({ scroll: { speed: 90 }, thumbSpeed: 80 });
    expect(helperConfig(settingsFor(saved, null)).mouse.scroll).toEqual({ speed: 50, acceleration: true, smooth: true });
  });
});

describe('settingsFor', () => {
  const saved = {
    buttons: { back: { action: 'Volume down' } },
    apps: { Brave: { buttons: { back: { action: 'Copy' } }, pointScroll: { pointerSpeed: 80 } } }
  };

  it('gives an application its own buttons and pointer values', () => {
    expect(helperConfig(settingsFor(saved, 'Brave')).mouse).toEqual({ dpi: 2800, buttons: { back: { action: 'copy' }, gesture: desktops }, thumbwheel: zoom, ...wheels });
  });

  it('goes back to global, and to the default speed, elsewhere', () => {
    for (const app of [null, 'Kate']) {
      expect(helperConfig(settingsFor(saved, app)).mouse).toEqual({ dpi: 1000, buttons: { back: { action: 'volume_down' }, gesture: desktops }, thumbwheel: zoom, ...wheels });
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
