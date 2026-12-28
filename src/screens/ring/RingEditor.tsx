import { useCallback, useState } from 'react';
import { PLUGINS } from '../../../shared/catalog/ring';
import { Icons } from '../../components/art';
import { Toggle } from '../../components/controls';
import { Popover } from '../../components/Popover';
import { useEscape } from '../../components/useEscape';
import { DEVICES } from '../../devices';
import { t } from '../../i18n';
import { shortcutFrom } from '../../store/buttons';
import { profileOf, redo, setSlot, undo, useHistory, useRing, useRingView } from '../../store/ring';
import { saveAndReturn } from '../../store/ringReturn';
import { STATUS_TEXT, useShortcutStatus } from '../../store/ringShortcut';
import { ActionGrid, PickerHeader } from '../device/ActionPicker';
import { AddProfile } from './AddProfile';
import { ProfileTabs } from './ProfileTabs';
import { RingCanvas } from './RingCanvas';

const CATEGORIES = PLUGINS.flatMap((p) => p.categories);
const ALL = [...new Set(CATEGORIES.flatMap((c) => c.actions))];
const categoryOf = (a: string) => CATEGORIES.find((c) => c.actions.includes(a))!.name;
const SUGGESTED = ['Play/Pause', 'Screenshot', 'Emoji', 'Calculator', 'Lock Screen', 'Keyboard shortcut'];

/** Size, keyboard shortcut and the per-application switch. */
function RingSettings({ onClose }: { onClose(): void }) {
  const { size, shortcut, adaptToApp } = useRing();
  const [problem, setProblem] = useState(false);
  const status = useShortcutStatus((s) => s.status);
  return (
    <Popover anchor="[data-anchor=ring-settings]" label={t('Ring options')} onClose={onClose}>
      <PickerHeader title={t('Ring options')} onClose={onClose} />
      <div className="segmented" role="radiogroup" aria-label={t('Size')}>
        {(['Small', 'Medium (Default)', 'Large'] as const).map((o) => (
          <button key={o} role="radio" aria-checked={size === o} onClick={() => useRing.setState({ size: o })}>
            {t(o === 'Medium (Default)' ? 'Medium' : o)}
          </button>
        ))}
      </div>
      <div className="field">
        <input className="recorder small" aria-label={t('Ring keyboard shortcut')} readOnly placeholder={t('Shortcut')} value={shortcut}
          onKeyDown={(e) => {
            if (e.key === 'Tab' || e.key === 'Escape') return;
            e.preventDefault();
            const next = shortcutFrom(e);
            if (!next) return;
            // Shift alone only changes the character typed, so it does not count as a modifier.
            const ok = e.ctrlKey || e.altKey || e.metaKey;
            setProblem(!ok);
            if (ok) useRing.setState({ shortcut: next });
          }} />
        {shortcut && <button className="icon" aria-label={t('Clear shortcut')} onClick={() => useRing.setState({ shortcut: '' })}>✕</button>}
      </div>
      {problem && <p role="alert" className="chip-warning">{t('Add Ctrl, Alt or Super to the key.')}</p>}
      {shortcut && status !== 'active' && status !== 'none' && <p role="status" className="chip-warning">{t(STATUS_TEXT[status])}</p>}
      <Toggle label={t('Adapt to App')} checked={adaptToApp} onChange={(v) => useRing.setState({ adaptToApp: v })} />
      <button className="more" onClick={() => void window.ringBridge?.open()}>{t('Try the ring')}</button>
    </Popover>
  );
}

export function RingEditor({ onClose }: { onClose(): void }) {
  const state = useRing();
  const history = useHistory();
  const app = useRingView((v) => v.tab);
  const setApp = (tab: string) => useRingView.setState({ tab });
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  // Opened from a button or key, finishing goes back there; opened directly, back leads home.
  const from = useRingView((v) => v.from);
  const done = () => setUnsaved(!saveAndReturn());
  const profile = profileOf(state, app) ?? profileOf(state, '')!;
  const action = selected === null ? null : profile.slots[selected] ?? null;
  const deselect = useCallback(() => setSelected(null), []);
  const closeSettings = useCallback(() => setSettings(false), []);
  useEscape(selected !== null, deselect);

  if (adding) return <main className="ring-editor"><AddProfile onDone={(a) => { setAdding(false); if (a !== undefined) { setApp(a); deselect(); } }} /></main>;

  return (
    <main className="ring-editor">
      <header className="topbar">
        <button className="round" aria-label={from ? t('Back to {name}', { name: DEVICES[from.device].name }) : t('Back to Home')}
          onClick={from ? done : onClose}>{Icons.back}</button>
        <h1>{t('Actions Ring')}</h1>
        <ProfileTabs app={app} onApp={(a) => { setApp(a); deselect(); }} onAdd={() => setAdding(true)} />
        <div className="topbar-end">
          {from && <button className="primary" onClick={done}>{t('Done')}</button>}
          <button className="round" data-anchor="ring-settings" aria-label={t('Ring options')} title={t('Ring options')} aria-expanded={settings}
            onClick={() => setSettings(!settings)}>{Icons.gear}</button>
        </div>
      </header>
      {unsaved && <p role="alert" className="chip-warning">{t('Not saved. Press Done to try again.')}</p>}
      <RingCanvas profile={profile} selected={selected} onSelect={setSelected} />
      <div className="history">
        <button className="round" aria-label={t('Undo')} title={t('Undo')} disabled={!history.past.length} onClick={undo}>↶</button>
        <button className="round" aria-label={t('Redo')} title={t('Redo')} disabled={!history.future.length} onClick={redo}>↷</button>
      </div>
      {selected !== null && (
        <Popover key={`${profile.id}-${selected}`} anchor={`[data-anchor=slot-${selected}]`} label={t('Slot {n}', { n: selected + 1 })} onClose={deselect}>
          <PickerHeader title={t('Slot {n}', { n: selected + 1 })} onClose={deselect} />
          <ActionGrid suggested={SUGGESTED} all={ALL} group={categoryOf} selected={action} onPick={(a) => setSlot(profile.id, selected, a)} />
          {action && <button className="more danger" onClick={() => { setSlot(profile.id, selected, null); deselect(); }}>{t('Remove action')}</button>}
        </Popover>
      )}
      {settings && <RingSettings onClose={closeSettings} />}
    </main>
  );
}
