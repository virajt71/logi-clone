/** Settings' Appearance pages: the themes and Home view, and making a theme of one's own. */
import { useEffect, useState, type CSSProperties } from 'react';
import { Icons } from '../../components/art';
import { t } from '../../i18n';
import { deleteTheme, KEPT, mineId, saveTheme, themeOf, useAppearance, type HomeView } from '../../store/appearance';
import { colours, fromHsl, isColour, isLight, PRESETS, toHsl, type Theme } from '../../store/theme';

export const VIEWS: [HomeView, string][] = [['cards', 'Cards'], ['grid', 'Grid'], ['list', 'List']];

function Head({ title, onBack, onClose }: { title: string; onBack(): void; onClose(): void }) {
  return (
    <header>
      <button className="icon back" aria-label={t('Back')} onClick={onBack}>{Icons.back}</button>
      <h2>{title}</h2>
      <button className="icon" aria-label={t('Close')} onClick={onClose}>✕</button>
    </header>
  );
}

function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: [T, string][]; value: T; onPick(v: T): void }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([id, name]) => <button key={id} role="radio" aria-checked={value === id} onClick={() => onPick(id)}>{name}</button>)}
    </div>
  );
}

function Tile({ theme, on, onPick }: { theme: Theme; on: boolean; onPick(): void }) {
  const c = colours(theme);
  return (
    <button className="theme-tile" role="radio" aria-checked={on} onClick={onPick}>
      <span aria-hidden="true" style={{ '--a': c['--bg-app'], '--b': c['--card'], '--c': c['--text-secondary'], '--d': c['--accent'] } as CSSProperties} />
      <small>{theme.name}</small>
    </button>
  );
}

type Part = 'bg' | 'card' | 'accent';
type Range = [number, number];

/** Three sliders and a colour code for one part. What is offered stays dark or softly light, never glaring. */
function Picker({ colour, part, light, onPick }: { colour: string; part: Part; light: boolean; onPick(hex: string): void }) {
  const bright: Range = part === 'bg' ? (light ? [74, 84] : [0, 22]) : part === 'card' ? (light ? [70, 94] : [6, 30]) : (light ? [16, 40] : [50, 80]);
  const strong: Range = part === 'accent' ? [30, 100] : [0, light ? 40 : 60];
  const within = (v: number, [lo, hi]: Range) => Math.max(lo, Math.min(hi, v));
  // Kept here while dragging, so that a grey does not forget its hue.
  const [hsl, setHsl] = useState(() => toHsl(colour));
  const [code, setCode] = useState<string | null>(null);
  const h = hsl[0], s = within(hsl[1], strong), l = within(hsl[2], bright);
  const apply = (next: [number, number, number]) => { setHsl(next); setCode(null); onPick(fromHsl(...next)); };
  const ramp = (at: (k: number) => string) => `linear-gradient(90deg, ${[0, 1 / 6, 1 / 3, 0.5, 2 / 3, 5 / 6, 1].map(at).join(', ')})`;
  const sliders: [string, string, number, Range, string, (v: number) => [number, number, number]][] = [
    [t('Color'), `${h}°`, h, [0, 360], ramp((k) => fromHsl(k * 360, 80, 55)), (v) => [v, Math.max(s, part === 'accent' ? 60 : 20), l]],
    [t('Strength'), `${s}%`, s, strong, ramp((k) => fromHsl(h, strong[0] + k * (strong[1] - strong[0]), light ? 70 : 40)), (v) => [h, v, l]],
    [t('Brightness'), `${l}%`, l, bright, ramp((k) => fromHsl(h, s, bright[0] + k * (bright[1] - bright[0]))), (v) => [h, s, v]]
  ];
  return (
    <>
      {sliders.map(([name, shown, value, [min, max], track, next]) => (
        <label key={name} className="track">
          <span><span>{name}</span><span>{shown}</span></span>
          <input type="range" dir="ltr" aria-label={name} min={min} max={max} value={value} style={{ background: track }} onChange={(e) => apply(next(Number(e.target.value)))} />
        </label>
      ))}
      <div className="colour-code">
        <i aria-hidden="true" style={{ background: colour }} />
        <input className="search" aria-label={t('Color code')} spellCheck={false} maxLength={7} value={code ?? colour.toUpperCase()}
          onBlur={() => setCode(null)}
          onChange={(e) => {
            setCode(e.target.value);
            const typed = e.target.value.trim().replace(/^#?/, '#').toLowerCase();
            if (!isColour(typed)) return;
            const [th, ts, tl] = toHsl(typed);
            // A background decides for itself whether it is a dark or a light one.
            const limit: Range = part === 'bg' ? (tl > 50 ? [74, 84] : [0, 22]) : bright;
            const next: [number, number, number] = [th, within(ts, strong), within(tl, limit)];
            setHsl(next);
            onPick(fromHsl(...next));
          }} />
      </div>
    </>
  );
}

function Editor({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const draft = useAppearance((s) => s.draft);
  const [start] = useState(() => useAppearance.getState().draft);
  const [part, setPart] = useState<Part>('bg');
  // Starting over gives the sliders new colours to begin from.
  const [round, setRound] = useState(0);
  if (!draft || !start) return null;
  const set = (patch: Partial<Theme>) => useAppearance.setState({ draft: { ...draft, ...patch } });
  const light = isLight(draft.bg);
  const colour = part === 'bg' ? draft.bg : part === 'accent' ? draft.accent : (draft.card ?? colours(draft)['--card']!);
  const tone = (mode: 'dark' | 'soft') => {
    const [h, s] = toHsl(draft.bg);
    set({ bg: mode === 'dark' ? fromHsl(h, s, 10) : fromHsl(h, Math.min(s, 30), 78), card: null });
    setRound(round + 1);
  };
  return (
    <div className="app-settings">
      <Head title={t('Custom')} onBack={onBack} onClose={onClose} />
      <Choice<Part> label={t('Custom')} value={part} onPick={setPart} options={[['bg', t('Background')], ['card', t('Cards')], ['accent', t('Accent color')]]} />
      {part === 'bg' && <Choice label={t('Background')} value={light ? 'soft' : 'dark'} onPick={tone} options={[['dark', t('Dark')], ['soft', t('Soft light')]]} />}
      <Picker key={`${part}-${round}`} part={part} light={light} colour={colour}
        onPick={(hex) => set(part === 'bg' ? { bg: hex } : part === 'card' ? { card: hex } : { accent: hex })} />
      {part === 'card' && (
        <button className="pill" aria-pressed={draft.card === null} onClick={() => { set({ card: null }); setRound(round + 1); }}>{t('Auto')}</button>
      )}
      <input className="search" aria-label={t('Theme name')} maxLength={18} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
      <div className="backup-buttons">
        <button className="pill" onClick={() => { useAppearance.setState({ draft: start }); setRound(round + 1); }}>{t('Reset')}</button>
        <button className="pill primary" disabled={!draft.name.trim()} onClick={() => { saveTheme({ ...draft, name: draft.name.trim() }); onBack(); }}>{t('Save')}</button>
      </div>
    </div>
  );
}

export function Appearance({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const state = useAppearance();
  const [making, setMaking] = useState(false);
  // Leaving in any way, saved or not, takes the unsaved theme off the page.
  useEffect(() => () => useAppearance.setState({ draft: null }), []);
  if (making) return <Editor onBack={() => { useAppearance.setState({ draft: null }); setMaking(false); }} onClose={onClose} />;
  const create = () => {
    let n = 1;
    while (state.mine.some((m) => m.name === `${t('Custom')} ${n}`)) n++;
    useAppearance.setState({ draft: { ...themeOf(state), name: `${t('Custom')} ${n}` } });
    setMaking(true);
  };
  return (
    <div className="app-settings">
      <Head title={t('Appearance')} onBack={onBack} onClose={onClose} />
      <h3>{t('Theme')}</h3>
      <div className="themes" role="radiogroup" aria-label={t('Theme')}>
        {Object.entries(PRESETS).map(([id, theme]) => (
          <Tile key={id} theme={theme} on={state.theme === id} onPick={() => useAppearance.setState({ theme: id })} />
        ))}
      </div>
      <h3>{t('My themes')}</h3>
      <div className="themes">
        {state.mine.map((theme) => (
          <div key={theme.name} className="own-theme">
            <Tile theme={theme} on={state.theme === mineId(theme.name)} onPick={() => useAppearance.setState({ theme: mineId(theme.name) })} />
            <button className="remove" aria-label={t('Delete {name}', { name: theme.name })} title={t('Delete {name}', { name: theme.name })}
              onClick={() => deleteTheme(theme.name)}>✕</button>
          </div>
        ))}
        {/* With the list full, a new one takes the oldest one's place, so it says which. */}
        <button className="theme-tile new" title={state.mine.length >= KEPT ? t('Delete {name}', { name: state.mine[0]!.name }) : undefined} onClick={create}>
          <span aria-hidden="true">{Icons.plus}</span>
          <small>{t('New')}</small>
        </button>
      </div>
      <h3>{t('Home view')}</h3>
      <Choice label={t('Home view')} value={state.view} onPick={(view) => useAppearance.setState({ view })} options={VIEWS.map(([id, name]) => [id, t(name)])} />
    </div>
  );
}
