import { describe, expect, it } from 'vitest';
import { setWords, words } from './words';

describe('native words', () => {
  it('stays English until every word is sent', () => {
    expect(setWords(null)).toBe(false);
    expect(setWords({ exit: 'Beenden' })).toBe(false);
    expect(words().exit).toBe('Exit');
    expect(setWords({ ...words(), exit: 'Beenden' })).toBe(true);
    expect(words().exit).toBe('Beenden');
  });
});
