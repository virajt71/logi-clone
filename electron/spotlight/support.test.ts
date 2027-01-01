import { describe, expect, it } from 'vitest';
import { LENS_ENTRY, magnifySupported, spotlightSupported } from './support';

const plasma = { XDG_SESSION_TYPE: 'wayland', XDG_CURRENT_DESKTOP: 'KDE' };

describe('where the magnifier can be drawn', () => {
  it('is Windows, and KDE on Wayland once the package has told KWin about the helper', () => {
    expect(magnifySupported('win32', {}, () => false)).toBe(true);
    expect(magnifySupported('linux', plasma, (file) => file === LENS_ENTRY)).toBe(true);
    expect(magnifySupported('linux', plasma, () => false)).toBe(false);
    expect(magnifySupported('linux', { ...plasma, XDG_SESSION_TYPE: 'x11' }, () => true)).toBe(false);
    expect(magnifySupported('darwin', {}, () => true)).toBe(false);
    // macOS draws the highlight and the laser, as Windows does.
    expect(spotlightSupported('darwin', {})).toBe(true);
  });
});
