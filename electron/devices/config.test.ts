import { describe, expect, it } from 'vitest';
import { dpiFor, helperConfig } from './config';

describe('helperConfig', () => {
  it('asks for nothing when nothing was changed', () => {
    expect(helperConfig({})).toEqual({ mouse: {}, keyboard: {} });
    expect(helperConfig({ pointScroll: {}, buttons: {} })).toEqual({ mouse: {}, keyboard: {} });
  });

  it('leaves a control alone when its assignment is what it does anyway', () => {
    const buttons = { back: { action: 'Back' }, shift: { action: 'Shift wheel mode' }, thumbwheel: { action: 'Horizontal scroll' } };
    expect(helperConfig({ buttons }).mouse).toEqual({});
  });

  it('leaves a button alone while its custom gestures are empty', () => {
    expect(helperConfig({ buttons: { middle: { action: 'Gestures', preset: 'Custom' } } }).mouse).toEqual({});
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
      gesture: { gestures: { left: 'rotate_left', right: 'rotate_right', up: 'zoom_in', down: 'zoom_out', click: 'zoom_reset' } }
    });
    expect(mouse.thumbwheel).toEqual({ right: 'volume_up', left: 'volume_down' });
  });

  it('writes pointer and wheel settings only once they are set', () => {
    expect(helperConfig({ pointScroll: { pointerSpeed: 50 } }).mouse).toEqual({ dpi: 1000 });
    expect(helperConfig({ pointScroll: { smartShift: false } }).mouse).toEqual({ smartShift: { mode: 2, threshold: 255 } });
    expect(helperConfig({ pointScroll: { scrollDirection: 'Inverted' } }).mouse).toEqual({ invertScroll: true });
    expect([dpiFor(0), dpiFor(100), dpiFor(-5)]).toEqual([200, 4000, 200]);
  });

  it('sends the backlight pattern by number', () => {
    expect(helperConfig({ backlight: { on: true, pattern: 'Waves' } }).keyboard).toEqual({ backlight: { on: true, effect: 4 } });
  });
});
