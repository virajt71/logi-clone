import { describe, expect, it } from 'vitest';
import { useLanguage } from '../store/language';
import { LANGUAGES, parse, resolve, t } from './index';

const FILES = import.meta.glob<string>('./lang/*.txt', { query: '?raw', import: 'default', eager: true });
const english = parse(FILES['./lang/en.txt']!);
const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('translations', () => {
  it.each(LANGUAGES.map(([code]) => code).filter((c) => c !== 'en'))('%s matches the English list', (code) => {
    const file = FILES[`./lang/${code}.txt`]!;
    const lines = parse(file);
    expect(file.split('\n').filter(Boolean).length).toBe(lines.size);
    for (const [n, text] of lines) {
      expect(english.has(n), `line ${n}`).toBe(true);
      expect(places(text), `line ${n}: ${text}`).toEqual(places(english.get(n)!));
    }
    // A file may leave out what is the same as in English, but not much else.
    expect(lines.size).toBeGreaterThan(english.size * 0.9);
  });

  it('follows the computer unless a language was chosen', () => {
    expect(resolve('system', ['xx', 'en-GB'])).toBe('en');
    expect(resolve('en', ['de-DE'])).toBe('en');
    expect(resolve('system', [])).toBe('en');
  });

  it('keeps the English text for what has no translation', () => {
    useLanguage.setState({ choice: 'en' });
    expect(t('Remove {name}?', { name: 'Soul' })).toBe('Remove Soul?');
    expect(t('Not in any list')).toBe('Not in any list');
    useLanguage.setState({ choice: 'system' });
  });
});
