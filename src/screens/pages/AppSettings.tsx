import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icons } from '../../components/art';
import { Line } from '../../components/Card';
import { Toggle } from '../../components/controls';
import { toast } from '../../components/Toast';
import { currentLanguage, LANGUAGES, t } from '../../i18n';
import { useAppSettings } from '../../store/appSettings';
import { themeOf, useAppearance } from '../../store/appearance';
import {
  effectiveLayout, findLayouts, layoutName, readSystemLayout, SYSTEM, useKeyboardLayout, useSystemLayout, type Shape
} from '../../store/keyboardLayout';
import { useLanguage } from '../../store/language';
import { startTour } from '../../store/tour';
import { PickerHeader } from '../device/ActionPicker';
import { Appearance, VIEWS } from './Appearance';
import { BackupSection } from './BackupSection';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

/** Kept by the system rather than by this page, so it is asked for. Absent for a copy that cannot be. */
function StartAtSignIn() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => void window.windowBridge?.autostart().then(setOn).catch(() => {}), []);
  if (on === null) return null;
  return (
    <Toggle label={t('Start in background at sign-in')} checked={on}
      onChange={(v) => void window.windowBridge?.setAutostart(v).then(setOn)} />
  );
}

const SHAPES: [Shape, string][] = [['auto', 'Auto'], ['ansi', 'US shape'], ['iso', 'Europe shape']];

/** Without case or accents, so that "francais" finds "Français". */
const fold = (text: string) => text.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '');

interface Row { id: string; name: string; detail?: ReactNode; lang?: string }

/** A page of the pop-up: a searched list with one row pressed, which is in view when the page opens. */
function Chooser({ title, search, query, onQuery, rows, value, onPick, onBack, onClose, children }: {
  title: string; search: string; query: string; onQuery(query: string): void; rows: Row[]; value: string;
  onPick(id: string): void; onBack(): void; onClose(): void; children?: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div className="app-settings">
      <header>
        <button className="icon back" aria-label={t('Back')} onClick={onBack}>{Icons.back}</button>
        <h2>{title}</h2>
        <button className="icon" aria-label={t('Close')} onClick={onClose}>✕</button>
      </header>
      <input className="search" type="search" autoFocus aria-label={search} placeholder={search} value={query}
        onChange={(e) => onQuery(e.target.value)} />
      <div ref={list} className="action-list">
        {rows.length === 0 && <p>{t('No results')}</p>}
        {rows.map((row) => (
          <button key={row.id} className="action-row layout-row" aria-pressed={row.id === value} onClick={() => onPick(row.id)}>
            <span lang={row.lang} dir="auto">{row.name}</span>{row.detail}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

/** The interface's language, found by its own name, its English name or its code. */
function Languages({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const choice = useLanguage((s) => s.choice);
  const [query, setQuery] = useState('');
  const q = fold(query.trim());
  const matches = (...names: string[]) => names.some((n) => fold(n).includes(q));
  const rows: Row[] = [
    ...(matches(t('Use system language'), 'Use system language') ? [{ id: 'system', name: t('Use system language') }] : []),
    ...LANGUAGES.filter((names) => matches(...names)).map(([id, name, english]) => ({ id, name, lang: id, detail: <small dir="auto">{english}</small> }))
  ];
  return (
    <Chooser title={t('Language')} search={t('Search languages')} query={query} onQuery={setQuery} rows={rows}
      value={LANGUAGES.some(([code]) => code === choice) ? choice : 'system'}
      onPick={(picked) => useLanguage.setState({ choice: picked })} onBack={onBack} onClose={onClose} />
  );
}

/** The layouts found by name or id, and by the name of their country in the interface's language. */
function searchLayouts(query: string): [id: string, name: string][] {
  const q = fold(query.trim());
  const found = findLayouts(query);
  if (!q) return found;
  const countries = new Intl.DisplayNames([currentLanguage()], { type: 'region', fallback: 'none' });
  const more = findLayouts('').filter(([id]) =>
    id.length === 2 && !found.some(([f]) => f === id) && fold(countries.of(id.toUpperCase()) ?? '').includes(q));
  return [...more, ...found];
}

/** Which layout the keyboard is drawn with: the system's list, searched, and the shape of the board. */
function Layouts({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const { id, shape } = useKeyboardLayout();
  const system = useSystemLayout((s) => s.id);
  const [query, setQuery] = useState('');
  useEffect(readSystemLayout, []);
  let found = searchLayouts(query);
  // A variant is listed only when searched for, but the one in use is always there.
  if (!query.trim() && id !== SYSTEM && !found.some(([code]) => code === id)) {
    found = [...found, [id, layoutName(id)] as [string, string]].sort((a, b) => a[1].localeCompare(b[1]));
  }
  const q = fold(query.trim());
  const rows: Row[] = [
    ...([t(layoutName(SYSTEM)), layoutName(SYSTEM)].some((n) => fold(n).includes(q)) ? [{
      id: SYSTEM, name: t(layoutName(SYSTEM)),
      detail: system === null ? null : <small className="detected" dir="auto">{layoutName(effectiveLayout(SYSTEM, system))}</small>
    }] : []),
    ...found.map(([code, name]) => ({ id: code, name, detail: <small>{code}</small> }))
  ];
  return (
    <Chooser title={t('Keyboard layout')} search={t('Search layouts')} query={query} onQuery={setQuery} rows={rows} value={id}
      onPick={(picked) => useKeyboardLayout.setState({ id: picked })} onBack={onBack} onClose={onClose}>
      <div className="segmented" role="radiogroup" aria-label={t('Keyboard shape')}>
        {SHAPES.map(([value, label]) => (
          <button key={value} role="radio" aria-checked={shape === value} onClick={() => useKeyboardLayout.setState({ shape: value })}>{t(label)}</button>
        ))}
      </div>
    </Chooser>
  );
}

/** What the gear on Home opens: language, version and the three notices. */
export function AppSettings({ onClose }: { onClose(): void }) {
  const [choosing, setChoosing] = useState<'language' | 'layout' | 'look' | null>(null);
  const look = useAppearance();
  const layout = useKeyboardLayout((s) => s.id);
  const language = useLanguage((s) => s.choice);
  const spoken = LANGUAGES.find(([code]) => code === language)?.[1] ?? t('Use system language');
  if (choosing === 'language') return <Languages onBack={() => setChoosing(null)} onClose={onClose} />;
  if (choosing === 'layout') return <Layouts onBack={() => setChoosing(null)} onClose={onClose} />;
  if (choosing === 'look') return <Appearance onBack={() => setChoosing(null)} onClose={onClose} />;
  return (
    <div className="app-settings">
      <PickerHeader title={t('Settings')} onClose={onClose} />
      <Line label={t('Appearance')}>
        <button className="pill layout-choice" onClick={() => setChoosing('look')}>
          <i className="accent-dot" aria-hidden="true" />
          <span><bdi>{themeOf(look).name}</bdi> · {t(VIEWS.find(([id]) => id === look.view)![1])}</span> ›
        </button>
      </Line>
      <Line label={t('Language')}>
        <button className="pill layout-choice" onClick={() => setChoosing('language')}><span dir="auto">{spoken}</span> ›</button>
      </Line>
      <Line label={t('Keyboard layout')}>
        <button className="pill layout-choice" onClick={() => setChoosing('layout')}><span dir="auto">{t(layoutName(layout))}</span> ›</button>
      </Line>
      <Line label={t('Version {version}', { version: '0.1.0' })}>
        <button className="pill" onClick={() => toast(t('Updated by rebuilding the package'))}>{t('Check for update')}</button>
      </Line>
      <Line label={t('Tour')}>
        <button className="pill" onClick={() => { onClose(); startTour(); }}>{t('Show the tour')}</button>
      </Line>
      <StartAtSignIn />
      <BackupSection />
      <section>
        <h3>{t('Notifications')}</h3>
        <Switch id="lowBattery" label={t('Low battery')} />
        <Switch id="lockKeys" label={t('Caps/Num/Scroll lock')} />
        <Switch id="micMute" label={t('Mic mute/unmute')} />
      </section>
    </div>
  );
}
