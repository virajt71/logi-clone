import { describe, expect, it } from 'vitest';
import { useLanguage } from '../store/language';
import { CONTROLS, DIRECTIONS, PRESETS } from '../../shared/catalog/buttons';
import { DISABLEABLE_KEYS, KEYS } from '../../shared/catalog/keyboard';
import { PLUGINS } from '../../shared/catalog/ring';
import { STATUS_TEXT } from '../store/ringShortcut';
import { LANGUAGES, match, parse, resolve, t, templates } from './index';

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
    // Every line, also one that reads as in English, so that nothing new goes untranslated unnoticed.
    expect([...english.keys()].filter((n) => !lines.has(n))).toEqual([]);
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

describe('messages that arrive filled in', () => {
  const list = templates([
    'The receiver refused (error {code})', 'The receiver refused ({code})', 'The device cannot switch to channel {channel}',
    'the name “{name}” cannot be used', 'On {name}', '{n} sec', 'Level {n}'
  ]);

  it('are recognised by the entry they came from, the most exact one', () => {
    expect(match('The receiver refused (error 0x05)', list)).toEqual({ entry: 'The receiver refused (error {code})', values: { code: '0x05' } });
    expect(match('The receiver refused (0x05)', list)?.entry).toBe('The receiver refused ({code})');
    expect(match('the name “a.b (1)” cannot be used', list)?.values).toEqual({ name: 'a.b (1)' });
    expect(match('The receiver refused (error 0x05). More', list)).toBeUndefined();
  });

  it('leave alone what a short template would otherwise swallow', () => {
    for (const s of ['On battery', '5 sec', 'Level 2']) expect(match(s, list)).toBeUndefined();
  });

  it('are translated like the entry itself', () => {
    useLanguage.setState({ choice: 'de' });
    const entry = 'The screens go back by themselves in {n} seconds.';
    expect(t('The screens go back by themselves in 7 seconds.')).toBe(t(entry, { n: 7 }));
    expect(t(entry, { n: 7 })).not.toContain('screens');
    useLanguage.setState({ choice: 'system' });
  });
});

describe('the English list', () => {
  const listed = new Set(english.values());
  const missing = (strings: readonly string[]) => strings.filter((s) => !listed.has(s));
  // Named in a variable: these files are Node's, which the page's type check does not know.
  const load = (file: string) => import(/* @vite-ignore */ file) as Promise<Record<string, unknown>>;

  it('has every message the app keeps in one place', async () => {
    const flow = await load('../../electron/flow-engine/types');
    const kde = await load('../../electron/platform/linux/kde');
    expect(missing([
      ...Object.values(flow.REASON_TEXT as Record<string, string>), flow.UNREACHABLE as string, kde.KWIN_UNREACHABLE as string,
      ...Object.values(STATUS_TEXT)
    ])).toEqual([]);
  });

  it('has every name in the catalogue', () => {
    const controls = [...CONTROLS, ...KEYS];
    const ring = PLUGINS.flatMap((p) => [p.name, p.title, ...p.categories.flatMap((c) => [c.name, ...c.actions])]);
    expect(missing([...new Set([
      // F1 to F12 are the same in every language.
      ...controls.map((c) => c.name).filter((n) => !/^F\d+$/.test(n)),
      ...controls.flatMap((c) => [c.defaultAction, ...c.recommended, ...c.other]),
      ...DIRECTIONS.map((d) => d.label), ...Object.keys(PRESETS), ...Object.values(PRESETS).flat(),
      ...Object.values(DISABLEABLE_KEYS), ...ring
    ])])).toEqual([]);
  });
});
