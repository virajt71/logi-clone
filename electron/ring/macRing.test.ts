import { describe, expect, it } from 'vitest';
import { RING_UNAVAILABLE_MAC } from '../../shared/catalog/mac';
import { PLUGINS } from '../../shared/catalog/ring';
import { stepFor } from './run';

describe('ring items greyed out on macOS', () => {
  const all = [...new Set(PLUGINS.flatMap((p) => p.categories.flatMap((c) => c.actions)))];

  it('are exactly those that would do nothing there', () => {
    // The pop-up flips Adapt to App itself, and macOS has no Stop key.
    const dead = all.filter((a) => a !== 'Adapt to App On/Off' && (!stepFor(a) || a === 'Stop'));
    expect(Object.keys(RING_UNAVAILABLE_MAC).sort()).toEqual(dead.sort());
  });
});
