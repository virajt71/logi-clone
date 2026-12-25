import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { useEscape } from '../../components/useEscape';
import { activate, canRemove, duplicateProfile, profileOf, renameProfile, useRing, type RingProfile } from '../../store/ring';
import { exportFileName, writePackage } from '../../profilePackage';
import { AppTile } from '../device/AppProfiles';
import { DeleteProfile } from './DeleteProfile';

/** Tabs per application with a profile dropdown. It stays open until Escape or an outside click (spec 7.2 row 6). */
export function ProfileTabs({ app, onApp, onAdd, onEmptied }: {
  app: string; onApp(a: string): void; onAdd(): void;
  /** The last application profile has just been deleted. */
  onEmptied(): void;
}) {
  const state = useRing();
  const apps = [...new Set(state.profiles.map((p) => p.app ?? ''))];
  if (!apps.includes('')) apps.unshift('');
  const [open, setOpen] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [target, setTarget] = useState<RingProfile | null>(null);
  const [name, setName] = useState('');
  const [taken, setTaken] = useState(false);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState<RingProfile | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(null); setMenu(null); };
  useEscape(open !== null, close);
  useEffect(() => {
    if (open === null) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) close(); };
    window.addEventListener('pointerdown', outside);
    return () => window.removeEventListener('pointerdown', outside);
  }, [open]);
  useEffect(() => { if (target) dialog.current?.showModal(); }, [target]);

  const exportProfile = (p: RingProfile) => {
    close();
    setFailed(false);
    void window.ringBridge?.exportProfile(writePackage(p), exportFileName(p.name)).catch(() => setFailed(true));
  };

  const rename = (profile: RingProfile) => {
    setName(profile.name); setTaken(false); setTarget(profile); close();
  };

  // Stay on the application and show what it still has; with nothing left, go back to Global.
  const deleted = (gone: RingProfile) => {
    setDeleting(null);
    const { profiles } = useRing.getState();
    const tab = gone.app ?? '';
    const left = profiles.some((p) => (p.app ?? '') === tab);
    onApp(left ? tab : '');
    setMenu(null);
    setOpen(left ? tab : null);
    if (gone.app && !profiles.some((p) => p.app)) onEmptied();
  };

  return (
    <div className="app-tabs ring-tabs" ref={root}>
      {apps.map((a) => (
        <span key={a} className="ring-tab tab-wrap">
          <button className="tab" aria-label={a || 'Global'} title={a || 'Global'} aria-current={app === a} onClick={() => { onApp(a); close(); }}>
            {a ? <AppTile name={a} /> : Icons.grid}
          </button>
          {/* The same hover cross as the mouse and keyboard tabs; it deletes the profile in use. */}
          {a && <button className="remove" aria-label={`Delete ${profileOf(state, a)?.name}`} title="Delete profile"
            onClick={() => { close(); setDeleting(profileOf(state, a)!); }}>×</button>}
          <button className="chevron" aria-label={`${a || 'Global'} profiles`} aria-expanded={open === a}
            onClick={() => { onApp(a); setMenu(null); setOpen(open === a ? null : a); }}>▾</button>
          {open === a && (
            <div className="dropdown">
              {state.profiles.filter((p) => (p.app ?? '') === a).map((p) => (
                <div key={p.id} className="profile-row">
                  <button className={profileOf(state, a)?.id === p.id ? 'bare active' : 'bare'} onClick={() => { activate(p); close(); }}>
                    {profileOf(state, a)?.id === p.id ? '✓ ' : ''}{p.name}
                  </button>
                  <button className="bare" aria-label={`Options for ${p.name}`} aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)}>⋮</button>
                  {menu === p.id && (
                    <div className="submenu">
                      <button className="bare" onClick={() => rename(p)}>Rename</button>
                      <button className="bare" onClick={() => { duplicateProfile(p.id); close(); }}>Duplicate</button>
                      <button className="bare" onClick={() => exportProfile(p)}>Export</button>
                      <button className="bare" disabled={!canRemove(state, p)} onClick={() => { close(); setDeleting(p); }}>Delete</button>
                    </div>
                  )}
                </div>
              ))}
              <button className="bare" onClick={() => { close(); onAdd(); }}>+ ADD PROFILE</button>
            </div>
          )}
        </span>
      ))}
      <button className="tab" aria-label="Add Profile" title="Add Profile" onClick={onAdd}>{Icons.plus}</button>

      {failed && <p role="alert" className="warning">The profile could not be saved there.</p>}

      {target && (
        <dialog ref={dialog} aria-labelledby="profile-dialog" onClose={() => setTarget(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (renameProfile(target.id, name)) setTarget(null); else setTaken(true); }}>
            <h2 id="profile-dialog">Rename your Profile</h2>
            <p>Give your profile a name.</p>
            <div className="field">
              <input aria-label="Profile name" autoFocus value={name} onChange={(e) => { setName(e.target.value); setTaken(false); }} />
            </div>
            {taken && <p role="alert" className="warning">Another profile already has this name. Choose a different one.</p>}
            <p>
              <button type="submit" className="primary" disabled={!name.trim()}>CONFIRM</button>{' '}
              <button type="button" onClick={() => setTarget(null)}>CANCEL</button>
            </p>
          </form>
        </dialog>
      )}
      {deleting && <DeleteProfile profile={deleting} onCancel={() => setDeleting(null)} onDeleted={() => deleted(deleting)} />}
    </div>
  );
}
