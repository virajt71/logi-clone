/**
 * The interface's languages. Code keeps the English text, which is also what gets saved and compared, and
 * passes it through `t` where it is shown. `lang/en.txt` numbers every such string; each other file in
 * `lang/` gives the translation under the same number. What a file lacks is shown in English.
 */
import { useLanguage } from '../store/language';

/** Each language by its own name, as its speakers look for it. */
const NAMES: readonly (readonly [code: string, name: string])[] = [
  ['en', 'English'],
  // Europe
  ['be', 'Беларуская'], ['bg', 'Български'], ['bs', 'Bosanski'], ['ca', 'Català'], ['cs', 'Čeština'], ['cy', 'Cymraeg'],
  ['da', 'Dansk'], ['de', 'Deutsch'], ['el', 'Ελληνικά'], ['es', 'Español'], ['et', 'Eesti'], ['eu', 'Euskara'],
  ['fi', 'Suomi'], ['fr', 'Français'], ['ga', 'Gaeilge'], ['gl', 'Galego'], ['hr', 'Hrvatski'], ['hu', 'Magyar'],
  ['is', 'Íslenska'], ['it', 'Italiano'], ['lt', 'Lietuvių'], ['lv', 'Latviešu'], ['mk', 'Македонски'], ['mt', 'Malti'],
  ['nb', 'Norsk bokmål'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['pt', 'Português'], ['ro', 'Română'],
  ['ru', 'Русский'], ['sk', 'Slovenčina'], ['sl', 'Slovenščina'], ['sq', 'Shqip'], ['sr', 'Српски'], ['sv', 'Svenska'],
  ['tr', 'Türkçe'], ['uk', 'Українська'],
  // India
  ['as', 'অসমীয়া'], ['bn', 'বাংলা'], ['gu', 'ગુજરાતી'], ['hi', 'हिन्दी'], ['kn', 'ಕನ್ನಡ'], ['ml', 'മലയാളം'],
  ['mr', 'मराठी'], ['or', 'ଓଡ଼ିଆ'], ['pa', 'ਪੰਜਾਬੀ'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['ur', 'اردو'],
  // Elsewhere in Asia
  ['id', 'Bahasa Indonesia'], ['ja', '日本語'], ['ko', '한국어'], ['ms', 'Bahasa Melayu'], ['th', 'ไทย'],
  ['vi', 'Tiếng Việt'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文']
];

const FILES = import.meta.glob<string>('./lang/*.txt', { query: '?raw', import: 'default', eager: true });

/** `number|text` per line, by number. */
export function parse(file: string): Map<number, string> {
  const lines = new Map<number, string>();
  for (const line of file.split('\n')) {
    const bar = line.indexOf('|');
    if (bar > 0) lines.set(Number(line.slice(0, bar)), line.slice(bar + 1).trimEnd());
  }
  return lines;
}

/** The languages there is a file for. */
export const LANGUAGES = NAMES.filter(([code]) => `./lang/${code}.txt` in FILES);

const read = (code: string) => parse(FILES[`./lang/${code}.txt`] ?? '');

const NUMBERS = new Map([...read('en')].map(([n, english]) => [english, n]));
const cache = new Map<string, Map<number, string>>();

/** The language to show: the one chosen, else the first of the computer's that there is a file for. */
export function resolve(choice: string, system: readonly string[]): string {
  const has = (code: string) => LANGUAGES.some(([c]) => c === code);
  if (has(choice)) return choice;
  for (const tag of system) {
    const [base = '', ...rest] = tag.split(/[-_]/);
    if (base === 'zh') return rest.some((p) => /^(hant|tw|hk|mo)$/i.test(p)) ? 'zh-TW' : 'zh-CN';
    // Norwegian is also reported as plain `no`, Filipino and Indonesian under old codes.
    const code = base === 'no' || base === 'nn' ? 'nb' : base === 'in' ? 'id' : base;
    if (has(code)) return code;
  }
  return 'en';
}

export const currentLanguage = () =>
  resolve(useLanguage.getState().choice, typeof navigator === 'undefined' ? [] : navigator.languages);

/** The English text in the current language, with `{name}` places filled in. */
export function t(english: string, values: Record<string, string | number> = {}): string {
  const code = currentLanguage();
  let lines = cache.get(code);
  if (!lines) cache.set(code, (lines = read(code)));
  const number = NUMBERS.get(english);
  const text = (number !== undefined && code !== 'en' && lines.get(number)) || english;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}
