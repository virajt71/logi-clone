/** The keyboard layout Windows starts typing with, as an XKB id, the names the drawing's layouts go by. */
import { execFile } from 'node:child_process';

/** By Windows' layout id (KLID). One that is not here has no counterpart, or none worth guessing. */
export const XKB_BY_KLID: Record<string, string> = {
  '00000409': 'us', '00010409': 'us(dvorak)', '00020409': 'us(intl)', '00030409': 'us(dvorak-l)', '00040409': 'us(dvorak-r)', '00000809': 'gb',
  '00000452': 'gb(extd)', '00001809': 'ie', '00000407': 'de', '00010407': 'de', '00000807': 'ch', '0000100c': 'ch(fr)', '0000040c': 'fr',
  '0000080c': 'be', '00000813': 'be', '0000040a': 'es', '0000080a': 'latam', '00000410': 'it', '00010410': 'it', '00000816': 'pt', '00000416': 'br',
  '00010416': 'br', '00000413': 'nl', '00000406': 'dk', '0000041d': 'se', '00000414': 'no', '0000040b': 'fi', '0000040f': 'is', '00000438': 'fo',
  '00000425': 'ee', '00000426': 'lv', '00010426': 'lv', '00000427': 'lt(ibm)', '00010427': 'lt', '00020427': 'lt(std)', '00000415': 'pl',
  '00010415': 'pl(qwertz)', '00000405': 'cz', '00010405': 'cz(qwerty)', '0000041b': 'sk', '0001041b': 'sk(qwerty)', '0000040e': 'hu',
  '00000418': 'ro', '00010418': 'ro(std)', '00020418': 'ro', '00000424': 'si', '0000041a': 'hr', '0000201a': 'rs', '00000c1a': 'rs',
  '0000081a': 'rs(latin)', '0000041c': 'al', '0000042f': 'mk', '0001042f': 'mk', '00000402': 'bg', '00030402': 'bg(phonetic)', '00000408': 'gr',
  '00000419': 'ru', '00010419': 'ru(typewriter)', '00000422': 'ua', '00020422': 'ua', '00000423': 'by', '0000041f': 'tr', '0001041f': 'tr(f)',
  '0000040d': 'il', '0002040d': 'il', '00000401': 'ara', '00010401': 'ara', '00020401': 'ara(azerty)', '00000429': 'ir', '00050429': 'ir',
  '00000420': 'pk', '00000463': 'af(ps)', '00000465': 'mv', '00000437': 'ge', '0000042b': 'am', '0000042c': 'az', '0000082c': 'az(cyrillic)',
  '0000043f': 'kz', '00000440': 'kg', '00000428': 'tj', '00000442': 'tm', '00000443': 'uz', '00000450': 'mn', '0000043a': 'mt', '00000461': 'np',
  '0000045b': 'lk', '00004009': 'in(eng)', '00000439': 'in', '00000445': 'in(ben)', '00020445': 'in(ben_inscript)', '00000446': 'in(guru)',
  '00000447': 'in(guj)', '00000448': 'in(ori)', '00000449': 'in(tam)', '0000044a': 'in(tel)', '0000044b': 'in(kan)', '0000044c': 'in(mal)',
  '0000044e': 'in(marathi)', '0000041e': 'th', '00000411': 'jp', '00000412': 'kr(kr104)', '00000404': 'us', '00000804': 'us', '00000451': 'cn(tib)',
  '00010480': 'cn(ug)', '00000453': 'kh', '00000454': 'la', '00010c00': 'mm', '0000042a': 'vn', '00001009': 'ca', '00000c0c': 'ca(fr-legacy)',
  '00011009': 'ca(multix)', '00000468': 'ng(hausa)', '0000046a': 'ng(yoruba)', '00000470': 'ng(igbo)', '00000481': 'nz(mao)',
  '0000105f': 'ma(tifinagh)', '0000045a': 'sy(syc)'
};

/** The values of one key as `reg query` prints them, by name. */
export function regValues(printed: string): Map<string, string> {
  return new Map([...printed.matchAll(/^\s+(\S+)\s+REG_SZ\s+(\S+)/gm)].map((m) => [m[1]!.toLowerCase(), m[2]!.toLowerCase()]));
}

/** The first layout Windows loads, through the substitute it may name for it. */
export function layoutOf(preload: string, substitutes: string): string | null {
  const first = regValues(preload).get('1');
  if (!first) return null;
  const klid = regValues(substitutes).get(first) ?? first;
  // A variant the table lacks is drawn as its language's first layout. Ids starting A are someone's own layout.
  return XKB_BY_KLID[klid] ?? (klid.startsWith('00') ? XKB_BY_KLID[`0000${klid.slice(4)}`] : undefined) ?? null;
}

const query = (key: string) => new Promise<string>((resolve) =>
  execFile('reg', ['query', `HKCU\\Keyboard Layout\\${key}`], { encoding: 'utf8', timeout: 3000, windowsHide: true },
    (error, out) => resolve(error ? '' : out)));

export async function windowsLayout(): Promise<string | null> {
  const [preload, substitutes] = await Promise.all([query('Preload'), query('Substitutes')]);
  return layoutOf(preload, substitutes);
}
