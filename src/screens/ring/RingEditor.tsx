import { useCallback, useState } from 'react';
import { PLUGINS } from '../../../shared/catalog/ring';
import { RING_SCALE } from '../../../shared/ring/bridge';
import { Icons } from '../../components/art';
import { Toggle } from '../../components/controls';
import { Popover } from '../../components/Popover';
import { toast } from '../../components/Toast';
import { useEscape } from '../../components/useEscape';
import { DEVICES } from '../../devices';
import { t } from '../../i18n';
import { shortcutFrom, shortcutLabel } from '../../store/buttons';
import { RING_UNAVAILABLE_MAC } from '../../../shared/catalog/mac';
import { isMac } from '../../platform';
import { profileOf, redo, restoreRing, setSlot, undo, useHistory, useRing, useRingView } from '../../store/ring';
import { saveAndReturn } from '../../store/ringReturn';
import { STATUS_TEXT, useShortcutStatus } from '../../store/ringShortcut';
import { ActionGrid, PickerHeader } from '../device/ActionPicker';
import { RingColumn } from './RingColumn';
import { RingCanvas } from './RingCanvas';

const CATEGORIES = PLUGINS.flatMap((p) => p.categories);
const ALL = [...new Set(CATEGORIES.flatMap((c) => c.actions))];
const categoryOf = (a: string) => CATEGORIES.find((c) => c.actions.includes(a))!.name;
const SUGGESTED = ['Play/Pause', 'Screenshot', 'Emoji', 'Calculator', 'Lock Screen', 'Keyboard shortcut'];

/** macOS only, for now: elsewhere the list is as it was. */
const DEAD: ReadonlySet<string> = new Set(isMac ? Object.keys(RING_UNAVAILABLE_MAC) : []);

/** Size, keyboard shortcut, the per-application switch and the way back to the defaults. */
function RingSettings({ profile, onClose }: { profile: string; onClose(): void }) {
  const { size, shortcut, adaptToApp } = useRing();
  const [problem, setProblem] = useState(false);
  const status = useShortcutStatus((s) => s.status);
  const restore = () => {
    const before = useRing.getState();
    restoreRing(profile);
    toast(t('Defaults restored'), () => useRing.setState(before));
  };
  return (
    <Popover anchor="[data-anchor=ring-settings]" label={t('Ring size')} below alone onClose={onClose}>
      <PickerHeader title={t('Ring size')} onClose={onClose} />
      <div className="segmented" role="radiogroup" aria-label={t('Size')}>
        {(['Small', 'Medium (Default)', 'Large'] as const).map((o) => (
          <button key={o} role="radio" aria-checked={size === o} onClick={() => useRing.setState({ size: o })}>
            {t(o === 'Medium (Default)' ? 'Medium' : o)}
          </button>
        ))}
      </div>
      <div className="field">
        <input className="recorder small" dir={shortcut ? 'ltr' : undefined} aria-label={t('Ring keyboard shortcut')} readOnly placeholder={t('Shortcut')} value={shortcutLabel(shortcut)}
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
      {problem && <p role="alert" className="chip-warning">{t(isMac ? 'Add Control, Option or Command to the key.' : 'Add Ctrl, Alt or Super to the key.')}</p>}
      {shortcut && status !== 'active' && status !== 'none' && <p role="status" className="chip-warning">{t(STATUS_TEXT[status])}</p>}
      <Toggle label={t('Adapt to App')} checked={adaptToApp} onChange={(v) => useRing.setState({ adaptToApp: v })} />
      <div className="settings-actions">
        <button className="more" onClick={() => void window.ringBridge?.open()}>{t('Try the ring')}</button>
        <button className="more" onClick={restore}>{t('Restore defaults')}</button>
      </div>
    </Popover>
  );
}

export function RingEditor({ onClose }: { onClose(): void }) {
  const state = useRing();
  const history = useHistory();
  const app = useRingView((v) => v.tab);
  const setApp = (tab: string) => useRingView.setState({ tab });
  const [selected, setSelected] = useState<number | null>(null);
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

  return (
    <main className="ring-editor">
      <header className="topbar">
        <button className="round back" aria-label={from ? t('Back to {name}', { name: DEVICES[from.device].name }) : t('Back to Home')}
          onClick={from ? done : onClose}>{Icons.back}</button>
        <h1 className="larger">{t('Actions Ring')}</h1>
        <div className="topbar-end">
          {from && <button className="primary" onClick={done}>{t('Done')}</button>}
          <button className="round" data-anchor="ring-settings" aria-label={t('Ring size')} title={t('Ring size')} aria-expanded={settings}
            onClick={() => setSettings(!settings)}>{Icons.gear}</button>
        </div>
      </header>
      {unsaved && <p role="alert" className="chip-warning">{t('Not saved. Press Done to try again.')}</p>}
      <div className="device-stage ring-stage">
        <RingColumn app={app} onApp={(a) => { setApp(a); deselect(); }} />
        <RingCanvas profile={profile} scale={RING_SCALE[state.size] ?? 1} selected={selected} onSelect={setSelected} />
      </div>
      <div className="history">
        <button disabled={!history.past.length} onClick={undo}>{Icons.undo}{t('Undo')}</button>
        <button disabled={!history.future.length} onClick={redo}>{Icons.redo}{t('Redo')}</button>
      </div>
      {selected !== null && (
        <Popover key={`${profile.id}-${selected}`} anchor={`[data-anchor=slot-${selected}]`} label={t('Slot {n}', { n: selected + 1 })} onClose={deselect}>
          <PickerHeader title={t('Slot {n}', { n: selected + 1 })} onClose={deselect} />
          <ActionGrid suggested={SUGGESTED.filter((a) => !DEAD.has(a))} all={ALL} unavailable={DEAD} reasonFor={(a) => RING_UNAVAILABLE_MAC[a]!} group={categoryOf} selected={action} onPick={(a) => setSlot(profile.id, selected, a)} />
          {action && <button className="more danger" onClick={() => { setSlot(profile.id, selected, null); deselect(); }}>{t('Remove action')}</button>}
        </Popover>
      )}
      {settings && <RingSettings profile={profile.id} onClose={closeSettings} />}
    </main>
  );
}
