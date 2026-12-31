import { describe, expect, it } from 'vitest';
import { gnomeLayout, kdeLayout, localectlLayout } from './layout';

describe('the computer\'s layout on Linux', () => {
  it('reads KDE\'s current entry, with its variant from kxkbrc', () => {
    const current = '{"type":"u","data":[1]}';
    const list = '{"type":"a(sss)","data":[[["us","","English (US)"],["de","","German"]]]}';
    expect(kdeLayout(current, list, '[Layout]\nLayoutList=us,de\nVariantList=,nodeadkeys\n')).toBe('de(nodeadkeys)');
    expect(kdeLayout(current, list, '')).toBe('de');
    expect(kdeLayout(current, list, 'LayoutList=us,fr\nVariantList=,bepo\n')).toBe('de');
    expect(kdeLayout('', list, '')).toBeNull();
  });

  it('reads GNOME\'s input sources', () => {
    expect(gnomeLayout("[('xkb', 'us+intl'), ('xkb', 'de')]\n")).toBe('us(intl)');
    expect(gnomeLayout("[('ibus', 'anthy'), ('xkb', 'jp')]")).toBe('jp');
    expect(gnomeLayout('@a(ss) []')).toBeNull();
  });

  it('reads localectl', () => {
    expect(localectlLayout('    VC Keymap: de\n   X11 Layout: de,us\n  X11 Variant: nodeadkeys,\n')).toBe('de(nodeadkeys)');
    expect(localectlLayout('   X11 Layout: us\n    X11 Model: pc105\n')).toBe('us');
    expect(localectlLayout('   X11 Layout: (unset)\n')).toBeNull();
    expect(localectlLayout('')).toBeNull();
  });
});
