import { useEffect, useState } from 'react';
import { Menu } from '../../components/Menu';
import { DIRECTIONS, GESTURE_ACTIONS, PRESETS, type Control } from '../../../shared/catalog/buttons';
import { ringLink } from '../../../shared/ring/bridge';
import { t } from '../../i18n';
import { gestureActions, keyboardKeys, presetOf, shortcutFrom, shortcutLabel, type Assignment, type Assignments } from '../../store/buttons';
import { openRingFrom } from '../../store/ringReturn';
import { ActionIcon } from '../ring/ActionIcon';
import { SPOTLIGHT_ACTION } from '../../../shared/spotlight';
import { SpotlightSettings } from './SpotlightSettings';
import { OpenTarget } from './OpenTarget';
import { MAC_UNAVAILABLE, OPENERS } from '../../../shared/catalog/mac';
import { isMac } from '../../platform';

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
      <h2><bdi>{title}</bdi></h2>
      {onReset && <button className="icon" aria-label={t('Reset')} title={t('Reset')} onClick={onReset}>↺</button>}
      <button className="icon" aria-label={t('Close')} onClick={onClose}>✕</button>
    </header>
  );
}

/** The actions that cannot be done on this system, as the app says. */
function useUnavailable(): ReadonlySet<string> {
  const [names, setNames] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    void window.deviceBridge?.unavailableActions?.().then((list) => setNames(new Set(list))).catch(() => {});
  }, []);
  return names;
}

/** Why an action is greyed out. A gesture's direction has nowhere to keep what to open. */
const reason = (a: string) => (!isMac ? 'Not available on this system'
  : MAC_UNAVAILABLE[a] ?? (OPENERS[a] ? 'Assign this to a button or key itself.' : 'Not available on this system'));

/** Search, a few suggestions as tiles, and everything else on request. */
export function ActionGrid({ suggested, all, selected, onPick, group = groupOf, unavailable, reasonFor = reason }:
  { suggested: readonly string[]; all: readonly string[]; selected: string | null; onPick(a: string): void; group?(a: string): string;
    unavailable?: ReadonlySet<string>; reasonFor?(a: string): string }) {
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(false);
  const q = query.trim().toLowerCase();
  const listed = q ? all.filter((a) => t(a).toLowerCase().includes(q)) : all;
  const off = (a: string) => unavailable?.has(a) === true;
  const why = (a: string) => (off(a) ? t(reasonFor(a)) : undefined);
  const row = (a: string) => (
    <button key={a} className="action-row" aria-pressed={a === selected} disabled={off(a)} title={why(a)} onClick={() => onPick(a)}><ActionIcon name={a} />{t(a)}</button>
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
            <button key={a} aria-pressed={a === selected} disabled={off(a)} title={why(a)} onClick={() => onPick(a)}><ActionIcon name={a} /><span>{t(a)}</span></button>
          ))}
        </div>
      )}
      {!q && <button className="more" onClick={() => setMore(!more)}>{t(more ? 'Fewer' : 'All actions')}</button>}
    </>
  );
}

/** Takes the next combination pressed. */
function Recorder({ value, onRecord }: { value: string | undefined; onRecord(keys: string): void }) {
  return (
    <input className="recorder" dir={value ? 'ltr' : undefined} aria-label={t('Keyboard shortcut')} readOnly autoFocus value={shortcutLabel(value ?? '')} placeholder={t('Press keys')}
      onKeyDown={(e) => {
        // Tab still moves focus and Escape still closes the pop-up.
        if (e.key === 'Tab' || e.key === 'Escape') return;
        e.preventDefault();
        const keys = shortcutFrom(e);
        if (keys) onRecord(keys);
      }} />
  );
}

/** The pop-up for one button or key. Changes apply at once, with no notice. */
export function ActionPicker({ store, control, profile, onClose }:
  { store: Assignments; control: Control; profile: string; onClose(): void }) {
  const { assign, assignmentOf } = store;
  const state = store.use();
  const current = assignmentOf(state, profile, control.id);
  const unavailable = useUnavailable();
  // A control's own action is done by the device, whatever we can do.
  const off = new Set([...unavailable].filter((a) => a !== control.defaultAction));
  // Where the pointer effect cannot be drawn there is nothing to adjust.
  const detailedFor = (action: string) => action === 'Gestures' || action === 'Keyboard shortcut'
    || (action === SPOTLIGHT_ACTION && window.spotlightBridge?.supported() === true)
    || (isMac && action in OPENERS);
  const detailed = detailedFor(current.action);
  // A number is one direction of a custom gesture: its list of actions, or the keys it sends.
  const [view, setView] = useState<'tiles' | 'detail' | number | { keys: number }>(detailed ? 'detail' : 'tiles');

  const change = (patch: Partial<Assignment>) => assign(profile, control.id, patch);
  const pick = (action: string) => {
    change({ action, shortcut: undefined, target: undefined });
    setView(detailedFor(action) ? 'detail' : 'tiles');
  };
  const reset = () => {
    change({ action: control.defaultAction, preset: undefined, custom: undefined, customShortcuts: undefined, shortcut: undefined, target: undefined });
    setView('tiles');
  };

  const all = [...new Set([...control.recommended, ...control.other])];
  const suggested = all.slice(0, 6);
  if (!suggested.includes(current.action) && all.includes(current.action)) suggested[suggested.length - 1] = current.action;

  const keysOf = (way: number) => current.customShortcuts?.[way] ?? undefined;
  const withKeys = (way: number, keys: string | null) => DIRECTIONS.map((_, i) => (i === way ? keys : keysOf(i) ?? null));

  return (
    <>
      <PickerHeader title={t(control.name)} onReset={current.action === control.defaultAction ? undefined : reset} onClose={onClose} />
      {typeof view === 'number' ? (
        <ActionGrid suggested={GESTURE_ACTIONS.slice(0, 6)} all={GESTURE_ACTIONS} selected={gestureActions(current)[view]!} unavailable={isMac ? new Set([...off, ...Object.keys(OPENERS)]) : off}
          onPick={(a) => {
            const custom = [...gestureActions(current)];
            custom[view] = a;
            // Keys belong to the shortcut they were pressed for.
            change({ custom, ...(a === 'Keyboard shortcut' ? {} : { customShortcuts: withKeys(view, null) }) });
            setView(a === 'Keyboard shortcut' ? { keys: view } : 'detail');
          }} />
      ) : typeof view === 'object' ? (
        <>
          <h3>{t(DIRECTIONS[view.keys]!.label)}</h3>
          <Recorder value={keysOf(view.keys)} onRecord={(keys) => change({ customShortcuts: withKeys(view.keys, keys) })} />
          <button className="more" onClick={() => setView(view.keys)}>{t('Change action')}</button>
          <button className="primary" onClick={() => setView('detail')}>{t('Done')}</button>
        </>
      ) : view === 'detail' && current.action === 'Gestures' ? (
        <>
          <Menu label={t('Gesture preset')} options={[...Object.keys(PRESETS), 'Custom']} value={presetOf(current)}
            onPick={(preset) => change({ preset })} />
          <div className="pad" dir="ltr">
            {gestureActions(current).map((a, i) => {
              const shown = (a === 'Keyboard shortcut' && shortcutLabel(keysOf(i) ?? '')) || t(a);
              return (
                <button key={DIRECTIONS[i]!.label} className={`way-${i}`} disabled={presetOf(current) !== 'Custom'}
                  title={`${t(DIRECTIONS[i]!.label)}: ${shown}`} onClick={() => setView(a === 'Keyboard shortcut' ? { keys: i } : i)}>
                  <ActionIcon name={a} /><span dir="auto">{shown}</span>
                </button>
              );
            })}
          </div>
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : view === 'detail' && current.action === 'Keyboard shortcut' ? (
        <>
          <Recorder value={current.shortcut} onRecord={(shortcut) => change({ shortcut })} />
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : view === 'detail' && isMac && current.action in OPENERS ? (
        <>
          <OpenTarget kind={OPENERS[current.action]!} value={current.target} onChange={(target) => change({ target })} />
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : view === 'detail' && current.action === SPOTLIGHT_ACTION && detailed ? (
        <>
          <SpotlightSettings />
          <button className="more" onClick={() => setView('tiles')}>{t('Change action')}</button>
        </>
      ) : (
        <>
          <ActionGrid suggested={suggested} all={all} selected={current.action} onPick={pick} unavailable={off} />
          {off.has(current.action) && <p>{t(reason(current.action))}</p>}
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
