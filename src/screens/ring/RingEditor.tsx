import { useCallback, useState } from 'react';
import { Icons } from '../../components/art';
import { DEVICES } from '../../devices';
import { saveAndReturn } from '../../store/ringReturn';
import { Toggle } from '../../components/controls';
import { useEscape } from '../../components/useEscape';
import { profileOf, redo, setSlot, undo, useHistory, useRing, useRingView } from '../../store/ring';
import { ActionBrowser } from './ActionBrowser';
import { AddProfile } from './AddProfile';
import { ProfileTabs } from './ProfileTabs';
import { RingCanvas } from './RingCanvas';
import { isRingDrag } from './drag';

export function RingEditor({ onClose }: { onClose(): void }) {
  const state = useRing();
  const history = useHistory();
  const app = useRingView((v) => v.tab);
  const setApp = (tab: string) => useRingView.setState({ tab });
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [popup, setPopup] = useState<'gear' | null>(null);
  const [dragging, setDragging] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  // Opened from a button or key, finishing goes back there; opened directly, back leads to the ring's page.
  const from = useRingView((v) => v.from);
  const done = () => setUnsaved(!saveAndReturn());
  const profile = profileOf(state, app) ?? profileOf(state, '')!;
  const action = selected === null ? null : profile.slots[selected] ?? null;
  const deselect = useCallback(() => { setSelected(null); setPopup(null); }, []);
  useEscape(selected !== null || popup !== null, deselect);

  if (adding) return <div className="overlay ring-editor"><AddProfile onDone={(a) => { setAdding(false); if (a !== undefined) { setApp(a); deselect(); } }} /></div>;

  return (
    <div className={dragging ? 'overlay ring-editor point-scroll dragging' : 'overlay ring-editor point-scroll'}
      onDragStart={(e) => { if (isRingDrag(e)) setDragging(true); }} onDragEnd={() => setDragging(false)} onDrop={() => setDragging(false)}>
      <div className="stage-wrap">
        <button className="bare overlay-back" aria-label={from ? `Back to ${DEVICES[from.device].name}` : 'Back to Actions Ring'}
          onClick={from ? done : onClose}>{Icons.back}</button>
        {from && <button className="primary ring-done" onClick={done}>Done</button>}
        <ProfileTabs app={app} onApp={(a) => { setApp(a); deselect(); }} onAdd={() => setAdding(true)} />
        {unsaved && <p role="alert" className="warning">Your changes could not be saved. They are still here: press Done to try again.</p>}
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
          <button className="bare" aria-label="Ring options" title="Ring options" aria-expanded={popup === 'gear'} onClick={() => setPopup(popup === 'gear' ? null : 'gear')}>{Icons.gear}</button>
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
