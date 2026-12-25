import { useCallback, useState } from 'react';
import { Icons } from '../../components/art';
import { Toggle } from '../../components/controls';
import { useEscape } from '../../components/useEscape';
import { canRemove, profileOf, redo, setSlot, undo, useHistory, useRing, type RingProfile } from '../../store/ring';
import { ActionBrowser } from './ActionBrowser';
import { AddProfile } from './AddProfile';
import { ProfileTabs } from './ProfileTabs';
import { RingCanvas } from './RingCanvas';
import { isRingDrag } from './drag';

export function RingEditor({ onClose }: { onClose(): void }) {
  const state = useRing();
  const history = useHistory();
  const [app, setApp] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [popup, setPopup] = useState<'wrench' | 'gear' | null>(null);
  const [dragging, setDragging] = useState(false);
  const [deleting, setDeleting] = useState<RingProfile | null>(null);
  const [emptied, setEmptied] = useState(false);
  const profile = profileOf(state, app) ?? profileOf(state, '')!;
  const action = selected === null ? null : profile.slots[selected] ?? null;
  const deselect = useCallback(() => { setSelected(null); setPopup(null); }, []);
  useEscape(selected !== null || popup !== null, deselect);

  if (adding) return <div className="overlay ring-editor"><AddProfile onDone={(a) => { setAdding(false); if (a !== undefined) { setApp(a); deselect(); } }} /></div>;

  return (
    <div className={dragging ? 'overlay ring-editor point-scroll dragging' : 'overlay ring-editor point-scroll'}
      onDragStart={(e) => { if (isRingDrag(e)) setDragging(true); }} onDragEnd={() => setDragging(false)} onDrop={() => setDragging(false)}>
      <div className="stage-wrap">
        <button className="bare overlay-back" aria-label="Back to Actions Ring" onClick={onClose}>{Icons.back}</button>
        <ProfileTabs app={app} onApp={(a) => { setApp(a); deselect(); }} onAdd={() => setAdding(true)}
          deleting={deleting} onDelete={setDeleting} onEmptied={() => setEmptied(true)} />
        <div className="profile-bar">
          <strong>{profile.name}</strong>
          {canRemove(state, profile) && <button className="destructive" onClick={() => setDeleting(profile)}>Delete profile</button>}
        </div>
        {emptied && !state.profiles.some((p) => p.app) && (
          <div className="no-profiles" role="status">
            <p>No application profiles</p>
            <button className="primary" onClick={() => setAdding(true)}>ADD PROFILE</button>
          </div>
        )}
        <RingCanvas profile={profile} selected={selected} onSelect={setSelected} />
        {selected !== null && action && (
          <section className="slot-popover" aria-label={action}>
            <header><span className="badge-os">OS</span> <strong>{action}</strong>
              <button className="bare" aria-label="Close" onClick={deselect}>✕</button></header>
            <p>Runs “{action}” from the ring.</p>
            <button onClick={() => { setSlot(profile.id, selected, null); setSelected(null); }}>Remove action</button>
          </section>
        )}
        <div className="history">
          <button className="bare" aria-label="Undo" title="Undo" disabled={!history.past.length} onClick={undo}>↶</button>
          <button className="bare" aria-label="Redo" title="Redo" disabled={!history.future.length} onClick={redo}>↷</button>
        </div>
        <div className="tools">
          <button className="bare" aria-label="Help" title="Help" aria-expanded={popup === 'wrench'} onClick={() => setPopup(popup === 'wrench' ? null : 'wrench')}>🔧</button>
          <button className="bare" aria-label="Ring options" title="Ring options" aria-expanded={popup === 'gear'} onClick={() => setPopup(popup === 'gear' ? null : 'gear')}>{Icons.gear}</button>
          {popup === 'wrench' && (
            <div className="tool-popup">
              {['How To', 'Support', "What's New"].map((t) => <button key={t} className="bare" disabled>{t}</button>)}
              <small>Not part of this recreation</small>
            </div>
          )}
          {popup === 'gear' && (
            <div className="tool-popup">
              <Toggle label="Adapt to App" checked={state.adaptToApp} onChange={(adaptToApp) => useRing.setState({ adaptToApp })} />
              <p>Automatically adapt device settings based on the active application</p>
            </div>
          )}
        </div>
      </div>
      <ActionBrowser hint={selected === null ? 'Drag an action onto the ring, or select a slot and click an action.' : `Click an action to put it in slot ${selected + 1}.`}
        onPick={(a) => { if (selected !== null) setSlot(profile.id, selected, a); }} />
    </div>
  );
}
