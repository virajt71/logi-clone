import { useState } from 'react';
import { Menu } from '../../components/Menu';
import { DIRECTIONS, GESTURE_ACTIONS, PRESETS, type Control } from '../../../shared/catalog/buttons';
import { ringLink } from '../../../shared/ring/bridge';
import { t } from '../../i18n';
import { gestureActions, keyboardKeys, presetOf, shortcutFrom, type Assignment, type Assignments } from '../../store/buttons';
import { openRingFrom } from '../../store/ringReturn';
import { ActionIcon } from '../ring/ActionIcon';

const GROUPS: readonly [name: string, match: RegExp][] = [
  ['Editing', /^(Copy|Cut|Paste|Undo|Redo|Keyboard shortcut|Right Ctrl|Insert)$/],
  ['Media', /Play|Next|Previous|^Stop$|Volume|Mute|Dictation|Backlight|rightness/],
  ['Window', /window|desktop|Task view|Switch application|Start menu|Snap/i],
  ['Navigate', /Back|Forward|click|button|scroll|Zoom|Pan|Rotate|tab|wheel|Gestures|^Home$|^End$|Page/],
  ['Apps', /Calculator|Emoji|folder|menu|capture|screen|Show Actions Ring|Lock/i]
];

export const groupOf = (action: string) => GROUPS.find(([, match]) => match.test(action))?.[0] ?? 'More';

export function PickerHeader({ title, onReset, onClose }: { title: string; onReset?: () => void; onClose(): void }) {
  return (
    <header>
      <h2>{title}</h2>
      {onReset && <button className="icon" aria-label={t('Reset')} title={t('Reset')} onClick={onReset}>↺</button>}
      <button className="icon" aria-label={t('Close')} onClick={onClose}>✕</button>
    </header>
  );
}

/** Search, a few suggestions as tiles, and everything else on request. */
export function ActionGrid({ suggested, all, selected, onPick, group = groupOf }:
  { suggested: readonly string[]; all: readonly string[]; selected: string | null; onPick(a: string): void; group?(a: string): string }) {
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(false);
  const q = query.trim().toLowerCase();
  const listed = q ? all.filter((a) => t(a).toLowerCase().includes(q)) : all;
  const row = (a: string) => (
    <button key={a} className="action-row" aria-pressed={a === selected} onClick={() => onPick(a)}><ActionIcon name={a} />{t(a)}</button>
  );
  return (
    <>
      <input className="search" type="search" autoFocus aria-label={t('Search actions')} placeholder={t('Search')} value={query}
        onChange={(e) => setQuery(e.target.value)} />
      {q || more ? (
        <div className="action-list">
          {listed.length === 0 && <p>{t('No results')}</p>}
          {[...new Set(listed.map(group))].map((g) => (
            <div key={g}><h3>{t(g)}</h3>{listed.filter((a) => group(a) === g).map(row)}</div>
          ))}
        </div>
      ) : (
        <div className="action-tiles">
          {suggested.map((a) => (
            <button key={a} aria-pressed={a === selected} onClick={() => onPick(a)}><ActionIcon name={a} /><span>{t(a)}</span></button>
          ))}
        </div>
      )}
      {!q && <button className="more" onClick={() => setMore(!more)}>{t(more ? 'Fewer' : 'All actions')}</button>}
    </>
  );
}

/** The pop-up for one button or key. Changes apply at once, with no notice. */
export function ActionPicker({ store, control, profile, onClose }:
  { store: Assignments; control: Control; profile: string; onClose(): void }) {
  const { assign, assignmentOf, conflicts } = store;
  const state = store.use();
  const current = assignmentOf(state, profile, control.id);
  const detailed = current.action === 'Gestures' || current.action === 'Keyboard shortcut';
  const [view, setView] = useState<'tiles' | 'detail' | number>(detailed ? 'detail' : 'tiles');
  const [picked, setPicked] = useState(false);
  const clashes = picked ? conflicts(state, profile, control.id) : [];

  const change = (patch: Partial<Assignment>) => assign(profile, control.id, patch);
  const pick = (action: string) => {
    setPicked(true);
    change({ action, shortcut: undefined });
    setView(action === 'Gestures' || action === 'Keyboard shortcut' ? 'detail' : 'tiles');
  };
  const reset = () => {
    change({ action: control.defaultAction, preset: undefined, custom: undefined, shortcut: undefined });
    setPicked(false);
    setView('tiles');
  };

  const all = [...new Set([...control.recommended, ...control.other])];
  const suggested = all.slice(0, 6);
  if (!suggested.includes(current.action) && all.includes(current.action)) suggested[suggested.length - 1] = current.action;

  return (
    <>
      <PickerHeader title={t(control.name)} onReset={current.action === control.defaultAction ? undefined : reset} onClose={onClose} />
      {clashes.length > 0 && <p className="chip-warning" role="alert">{t('Also on {controls}', { controls: clashes.map((c) => t(c)).join(', ') })}</p>}
      {typeof view === 'number' ? (
        <ActionGrid suggested={GESTURE_ACTIONS.slice(0, 6)} all={GESTURE_ACTIONS} selected={gestureActions(current)[view]!}
          onPick={(a) => {
            const custom = [...gestureActions(current)];
            custom[view] = a;
            change({ custom });
            setView('detail');
          }} />
      ) : view === 'detail' && current.action === 'Gestures' ? (
        <>
          <Menu label={t('Gesture preset')} options={[...Object.keys(PRESETS), 'Custom']} value={presetOf(current)}
            onPick={(preset) => change({ preset })} />
          <div className="pad">
            {gestureActions(current).map((a, i) => (
              <button key={DIRECTIONS[i]!.label} className={`way-${i}`} disabled={presetOf(current) !== 'Custom'}
                title={`${t(DIRECTIONS[i]!.label)}: ${t(a)}`} onClick={() => setView(i)}>
                <ActionIcon name={a} /><span>{t(a)}</span>
              </button>
            ))}
          </div>
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : view === 'detail' && current.action === 'Keyboard shortcut' ? (
        <>
          <input className="recorder" aria-label={t('Keyboard shortcut')} readOnly autoFocus value={current.shortcut ?? ''} placeholder={t('Press keys')}
            onKeyDown={(e) => {
              // Tab still moves focus and Escape still closes the pop-up.
              if (e.key === 'Tab' || e.key === 'Escape') return;
              e.preventDefault();
              const shortcut = shortcutFrom(e);
              if (shortcut) { setPicked(true); change({ shortcut }); }
            }} />
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : (
        <>
          <ActionGrid suggested={suggested} all={all} selected={current.action} onPick={pick} />
          {current.action === 'Show Actions Ring' && (
            <button className="primary" onClick={() => {
              // Straight to the ring belonging to this button or key.
              const device = store === keyboardKeys ? 'keyboard' : 'mouse';
              openRingFrom(device, profile, control.id, `link:${ringLink(device, control.id, profile)}`);
            }}>{t('Edit ring')}</button>
          )}
        </>
      )}
    </>
  );
}
