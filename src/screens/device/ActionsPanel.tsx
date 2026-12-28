import { useState, type ReactNode } from 'react';
import { DIRECTIONS, GESTURE_ACTIONS, PRESETS, type Control } from '../../../shared/catalog/buttons';
import { gestureActions, keyboardKeys, presetOf, shortcutFrom, type Assignment, type Assignments } from '../../store/buttons';
import { useNav } from '../../store/nav';
import { openRingFrom } from '../../store/ringReturn';
import { ringLink } from '../../../shared/ring/bridge';
import { t } from '../../i18n';

function ActionList({ actions, selected, onPick, detail }:
  { actions: readonly string[]; selected: string; onPick(a: string): void; detail?: ReactNode }) {
  return (
    <ul className="actions-list">
      {actions.map((a) => (
        <li key={a}>
          <label className={a === selected ? 'row selected' : 'row'}>
            <input type="radio" name="action" checked={a === selected} onChange={() => onPick(a)} />
            <span>{t(a)}</span>
            {(a === 'Show Actions Ring' || a === 'Open web page') && <span className="new">{t('NEW')}</span>}
          </label>
          {a === selected && detail}
        </li>
      ))}
    </ul>
  );
}

function Group({ title, open, onToggle, children }: { title: string; open: boolean; onToggle(): void; children: ReactNode }) {
  return (
    <section className="group">
      <button className="group-header" aria-expanded={open} onClick={onToggle}>{title} <span>{open ? '▴' : '▾'}</span></button>
      {open && children}
    </section>
  );
}

/** Actions picker for one mouse control (spec 3.5). Changes apply immediately. */
export function ActionsPanel({ store, control, profile }: { store: Assignments; control: Control; profile: string }) {
  const { assign, assignmentOf, conflicts } = store;
  const state = store.use();
  const open = useNav((s) => s.open);
  const current = assignmentOf(state, profile, control.id);
  const [query, setQuery] = useState('');
  const [smart, setSmart] = useState(false);
  const [other, setOther] = useState(() => control.other.includes(current.action));
  /** Index of the custom gesture direction being edited. */
  const [direction, setDirection] = useState<number | null>(null);
  /** What to restore if a conflicting choice is undone. */
  const [previous, setPrevious] = useState<Assignment | null>(null);

  if (direction !== null) {
    const custom = [...gestureActions(current)];
    return (
      <>
        <button className="bare" onClick={() => setDirection(null)}>← {t('Custom gestures')}</button>
        <p>{t(DIRECTIONS[direction]!.label)}</p>
        <ActionList actions={GESTURE_ACTIONS} selected={custom[direction]!}
          onPick={(a) => { custom[direction] = a; assign(profile, control.id, { custom }); }} />
      </>
    );
  }

  const pick = (action: string) => {
    setPrevious(current);
    assign(profile, control.id, { action, shortcut: undefined });
  };
  const clashes = previous ? conflicts(state, profile, control.id) : [];

  const detail = (
    <>
      {clashes.length > 0 && (
        <div className="warning" role="alert">
          <p>{t('{action} is already used on {controls}.', { action: t(current.action), controls: clashes.map((c) => t(c)).join(', ') })}</p>
          <button onClick={() => setPrevious(null)}>{t('KEEP')}</button>{' '}
          <button onClick={() => { assign(profile, control.id, { shortcut: undefined, ...previous }); setPrevious(null); }}>{t('UNDO')}</button>
        </div>
      )}
      {current.action === 'Gestures' && (
        <div className="detail">
          <p>{t('Choose a preset or select custom to create your own.')}</p>
          <select aria-label={t('Gesture preset')} value={presetOf(current)} onChange={(e) => assign(profile, control.id, { preset: e.target.value })}>
            {[...Object.keys(PRESETS), 'Custom'].map((p) => <option key={p} value={p}>{t(p)}</option>)}
          </select>
          <ul className="gestures">
            {gestureActions(current).map((a, i) => {
              const row = <><span aria-hidden="true">{DIRECTIONS[i]!.glyph}</span><span><small>{t(DIRECTIONS[i]!.label)}</small><strong>{t(a)}</strong></span></>;
              return (
                <li key={DIRECTIONS[i]!.label}>
                  {presetOf(current) === 'Custom' ? <button onClick={() => setDirection(i)}>{row}</button> : <div>{row}</div>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {current.action === 'Keyboard shortcut' && (
        <div className="detail">
          <p>{t("Press key combination to assign shortcut (Eg. 'Ctrl + C' for Copy)")}</p>
          <div className="field">
            <input aria-label={t('Keyboard shortcut')} readOnly value={current.shortcut ?? ''} placeholder={t('Press keys')}
              onKeyDown={(e) => {
                // Tab still moves focus and Escape still closes the panel.
                if (e.key === 'Tab' || e.key === 'Escape') return;
                e.preventDefault();
                const shortcut = shortcutFrom(e);
                if (shortcut) { setPrevious(current); assign(profile, control.id, { shortcut }); }
              }} />
            {current.shortcut && <button aria-label={t('Clear shortcut')} onClick={() => assign(profile, control.id, { shortcut: '' })}>✕</button>}
          </div>
        </div>
      )}
      {current.action === 'Show Actions Ring' && (
        <div className="detail">
          <p>{t('Actions Ring is a customizable digital extension of your device that gives you access to tools, profiles and more in one press.')}</p>
          <button className="link" onClick={() => {
            // Straight to the ring belonging to this button or key.
            const device = store === keyboardKeys ? 'keyboard' : 'mouse';
            openRingFrom(device, profile, control.id, `link:${ringLink(device, control.id, profile)}`);
          }}>{t('CONFIGURE ACTIONS RING')}</button>
        </div>
      )}
    </>
  );

  const list = (actions: readonly string[]) => <ActionList actions={actions} selected={current.action} onPick={pick} detail={detail} />;
  const q = query.trim().toLowerCase();
  const results = [...control.recommended, ...control.other].filter((a) => t(a).toLowerCase().includes(q));

  return (
    <>
      <input className="search" type="search" aria-label={t('Search actions')} placeholder={t('Search')} value={query}
        onChange={(e) => setQuery(e.target.value)} />
      {q ? (
        <>
          <h3>{t('RESULTS')}</h3>
          {results.length ? list(results) : <p>{t('No results')}</p>}
        </>
      ) : (
        <>
          <h3>{t('RECOMMENDED')}</h3>
          {list(control.recommended)}
          {control.id !== 'thumbwheel' && (
            <Group title={t('SMART ACTIONS')} open={smart} onToggle={() => setSmart(!smart)}>
              <button className="link" onClick={() => open({ screen: 'page', id: 'smart-actions' })}>{t('Create Smart Actions')}</button>
            </Group>
          )}
          <Group title={t('OTHER ACTIONS')} open={other} onToggle={() => setOther(!other)}>
            {list(control.other)}
          </Group>
        </>
      )}
    </>
  );
}
