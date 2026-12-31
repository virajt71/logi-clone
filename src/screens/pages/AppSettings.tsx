import { useEffect, useState } from 'react';
import { Icons } from '../../components/art';
import { Line } from '../../components/Card';
import { Toggle } from '../../components/controls';
import { Menu } from '../../components/Menu';
import { toast } from '../../components/Toast';
import { LANGUAGES, t } from '../../i18n';
import { useAppSettings } from '../../store/appSettings';
import { themeOf, useAppearance } from '../../store/appearance';
import { findLayouts, layoutName, useKeyboardLayout, type Shape } from '../../store/keyboardLayout';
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

/** Which layout the keyboard is drawn with: the system's list, searched, and the shape of the board. */
function Layouts({ onBack, onClose }: { onBack(): void; onClose(): void }) {
  const { id, shape } = useKeyboardLayout();
  const [query, setQuery] = useState('');
  const found = findLayouts(query);
  return (
    <div className="app-settings">
      <header>
        <button className="icon" aria-label={t('Back')} onClick={onBack}>{Icons.back}</button>
        <h2>{t('Keyboard layout')}</h2>
        <button className="icon" aria-label={t('Close')} onClick={onClose}>✕</button>
      </header>
      <input className="search" type="search" autoFocus aria-label={t('Search layouts')} placeholder={t('Search layouts')} value={query}
        onChange={(e) => setQuery(e.target.value)} />
      <div className="action-list">
        {found.length === 0 && <p>{t('No results')}</p>}
        {found.map(([code, name]) => (
          <button key={code} className="action-row layout-row" aria-pressed={code === id} onClick={() => useKeyboardLayout.setState({ id: code })}>
            <span>{name}</span><small>{code}</small>
          </button>
        ))}
      </div>
      <div className="segmented" role="radiogroup" aria-label={t('Keyboard shape')}>
        {SHAPES.map(([value, label]) => (
          <button key={value} role="radio" aria-checked={shape === value} onClick={() => useKeyboardLayout.setState({ shape: value })}>{t(label)}</button>
        ))}
      </div>
    </div>
  );
}

/** What the gear on Home opens: language, version and the three notices. */
export function AppSettings({ onClose }: { onClose(): void }) {
  const [choosing, setChoosing] = useState<'layout' | 'look' | null>(null);
  const look = useAppearance();
  const layout = useKeyboardLayout((s) => s.id);
  const language = useLanguage((s) => s.choice);
  const name = (code: string) => LANGUAGES.find(([c]) => c === code)?.[1] ?? t('Use system language');
  if (choosing === 'layout') return <Layouts onBack={() => setChoosing(null)} onClose={onClose} />;
  if (choosing === 'look') return <Appearance onBack={() => setChoosing(null)} onClose={onClose} />;
  return (
    <div className="app-settings">
      <PickerHeader title={t('Settings')} onClose={onClose} />
      <Line label={t('Appearance')}>
        <button className="pill layout-choice" onClick={() => setChoosing('look')}>
          <i className="accent-dot" aria-hidden="true" />
          <span>{themeOf(look).name} · {t(VIEWS.find(([id]) => id === look.view)![1])}</span> ›
        </button>
      </Line>
      <Line label={t('Language')}>
        <Menu label={t('Language')} options={['system', ...LANGUAGES.map(([code]) => code)]} value={language} name={name}
          onPick={(choice) => useLanguage.setState({ choice })} />
      </Line>
      <Line label={t('Keyboard layout')}>
        <button className="pill layout-choice" onClick={() => setChoosing('layout')}><span>{layoutName(layout)}</span> ›</button>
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
