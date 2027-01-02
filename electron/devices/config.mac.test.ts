import { afterAll, describe, expect, it, vi } from 'vitest';
import { CONTROLS, GESTURE_ACTIONS, PRESETS } from '../../shared/catalog/buttons';
import { KEYS } from '../../shared/catalog/keyboard';
import { MAC_UNAVAILABLE } from '../../shared/catalog/mac';
import { helperConfig, unavailableActions } from './config';

// Loaded as on a Linux machine without KDE, as on CI: asking for macOS must not depend on where it is asked.
const here = vi.hoisted(() => {
  const was = process.platform;
  Object.defineProperty(process, 'platform', { value: 'linux' });
  return was;
});
afterAll(() => { Object.defineProperty(process, 'platform', { value: here }); });

describe('what is sent to the helper on macOS', () => {
  const back = (saved: object, platform: NodeJS.Platform = 'darwin') =>
    helperConfig({ buttons: { back: saved as never } }, platform).mouse.buttons?.back;

  it('names what to open', () => {
    expect(back({ action: 'Open application', target: 'com.apple.Safari' })).toEqual({ action: 'open:app:com.apple.Safari' });
    expect(back({ action: 'Open file', target: '/tmp/a' })).toEqual({ action: 'open:path:/tmp/a' });
    expect(back({ action: 'Open folder', target: '/tmp' })).toEqual({ action: 'open:path:/tmp' });
    expect(back({ action: 'Open web page', target: 'https://x.test' })).toEqual({ action: 'open:url:https://x.test' });
    expect(back({ action: 'Open application' })).toBeUndefined();
    expect(back({ action: 'Open application', target: 'x' }, 'linux')).toBeUndefined();
  });

  it('takes back and forward over, which Safari and Finder ignore as mouse buttons', () => {
    expect(back({ action: 'Back' })).toEqual({ action: 'mouse_back_click' });
    expect(back({ action: 'Back' }, 'linux')).toBeUndefined();
  });

  it('shows the pointer effect', () => expect(back({ action: 'Spotlight Effects' })).toEqual({ action: 'spotlight' }));

  it('changes the input language', () => expect(back({ action: 'Input language' })).toEqual({ action: 'input_language' }));

  it('leaves unavailable exactly what it explains, of everything the pickers offer', () => {
    expect(unavailableActions('darwin').sort()).toEqual(Object.keys(MAC_UNAVAILABLE).sort());
    const offered = new Set([...[...CONTROLS, ...KEYS].flatMap((c) => [...c.recommended, ...c.other]), ...GESTURE_ACTIONS, ...Object.values(PRESETS).flat()]);
    expect(Object.keys(MAC_UNAVAILABLE).filter((a) => !offered.has(a))).toEqual([]);
  });
});
