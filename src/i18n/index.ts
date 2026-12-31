/**
 * The interface's languages. Code keeps the English text, which is also what gets saved and compared, and
 * passes it through `t` where it is shown. `lang/en.txt` numbers every such string; each other file in
 * `lang/` gives the translation under the same number. What a file lacks is shown in English.
 */
import { useLanguage } from '../store/language';

/** Each language by its own name, as its speakers look for it. */
const NAMES: readonly (readonly [code: string, name: string, english: string])[] = [
  ['en', 'English', 'English'],
  // Europe
  ['be', 'Беларуская', 'Belarusian'], ['bg', 'Български', 'Bulgarian'], ['bs', 'Bosanski', 'Bosnian'], ['ca', 'Català', 'Catalan'], ['cs', 'Čeština', 'Czech'], ['cy', 'Cymraeg', 'Welsh'],
  ['da', 'Dansk', 'Danish'], ['de', 'Deutsch', 'German'], ['el', 'Ελληνικά', 'Greek'], ['es', 'Español', 'Spanish'], ['et', 'Eesti', 'Estonian'], ['eu', 'Euskara', 'Basque'],
  ['fi', 'Suomi', 'Finnish'], ['fr', 'Français', 'French'], ['ga', 'Gaeilge', 'Irish'], ['gl', 'Galego', 'Galician'], ['hr', 'Hrvatski', 'Croatian'], ['hu', 'Magyar', 'Hungarian'],
  ['is', 'Íslenska', 'Icelandic'], ['it', 'Italiano', 'Italian'], ['lt', 'Lietuvių', 'Lithuanian'], ['lv', 'Latviešu', 'Latvian'], ['mk', 'Македонски', 'Macedonian'], ['mt', 'Malti', 'Maltese'],
  ['nb', 'Norsk bokmål', 'Norwegian'], ['nl', 'Nederlands', 'Dutch'], ['pl', 'Polski', 'Polish'], ['pt', 'Português', 'Portuguese'], ['ro', 'Română', 'Romanian'],
  ['ru', 'Русский', 'Russian'], ['sk', 'Slovenčina', 'Slovak'], ['sl', 'Slovenščina', 'Slovenian'], ['sq', 'Shqip', 'Albanian'], ['sr', 'Српски', 'Serbian'], ['sv', 'Svenska', 'Swedish'],
  ['tr', 'Türkçe', 'Turkish'], ['uk', 'Українська', 'Ukrainian'],
  // Right to left
  ['ar', 'العربية', 'Arabic'], ['fa', 'فارسی', 'Persian'], ['he', 'עברית', 'Hebrew'],
  // India
  ['as', 'অসমীয়া', 'Assamese'], ['bn', 'বাংলা', 'Bengali'], ['gu', 'ગુજરાતી', 'Gujarati'], ['hi', 'हिन्दी', 'Hindi'], ['kn', 'ಕನ್ನಡ', 'Kannada'], ['ml', 'മലയാളം', 'Malayalam'],
  ['mr', 'मराठी', 'Marathi'], ['or', 'ଓଡ଼ିଆ', 'Odia'], ['pa', 'ਪੰਜਾਬੀ', 'Punjabi'], ['ta', 'தமிழ்', 'Tamil'], ['te', 'తెలుగు', 'Telugu'], ['ur', 'اردو', 'Urdu'],
  // Elsewhere in Asia
  ['id', 'Bahasa Indonesia', 'Indonesian'], ['ja', '日本語', 'Japanese'], ['ko', '한국어', 'Korean'], ['ms', 'Bahasa Melayu', 'Malay'], ['th', 'ไทย', 'Thai'],
  ['vi', 'Tiếng Việt', 'Vietnamese'], ['zh-CN', '简体中文', 'Chinese (Simplified)'], ['zh-TW', '繁體中文', 'Chinese (Traditional)']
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

/** The fewest letters and signs, spaces aside, a template needs so as not to take any sentence for its own. */
const MIN_LITERAL = 12;

/** The entries with places, as patterns for a message that arrives already filled in; the most exact first. */
export function templates(entries: readonly string[]) {
  return entries.flatMap((entry) => {
    const parts = entry.split(/\{(\w+)\}/);
    const literal = parts.filter((_, i) => i % 2 === 0).join('').replace(/\s/g, '').length;
    if (parts.length < 3 || literal < MIN_LITERAL) return [];
    const source = parts.map((p, i) => (i % 2 ? '([^]+?)' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');
    return [{ entry, names: parts.filter((_, i) => i % 2), pattern: new RegExp(`^${source}$`), literal }];
  }).sort((a, b) => b.literal - a.literal);
}

/** The template a filled-in message came from, and what filled it. */
export function match(message: string, list: ReturnType<typeof templates>) {
  for (const { entry, names, pattern } of list) {
    const found = pattern.exec(message);
    if (found) return { entry, values: Object.fromEntries(names.map((name, i) => [name, found[i + 1]!])) };
  }
  return undefined;
}

const TEMPLATES = templates([...NUMBERS.keys()]);

/**
 * The English text in the current language, with `{name}` places filled in. A message made elsewhere with
 * its places already filled is recognised too, by the entry it came from.
 */
export function t(english: string, values: Record<string, string | number> = {}): string {
  const code = currentLanguage();
  let lines = cache.get(code);
  if (!lines) cache.set(code, (lines = read(code)));
  let number = NUMBERS.get(english);
  if (number === undefined && code !== 'en' && !Object.keys(values).length) {
    const found = match(english, TEMPLATES);
    if (found && lines.has(NUMBERS.get(found.entry)!)) {
      number = NUMBERS.get(found.entry);
      values = found.values;
      // A reason is often a message of its own.
      if (found.values.reason) values = { ...values, reason: t(found.values.reason) };
    }
  }
  const text = (number !== undefined && code !== 'en' && lines.get(number)) || english;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}
