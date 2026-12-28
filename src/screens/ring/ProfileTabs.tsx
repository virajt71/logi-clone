import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { useEscape } from '../../components/useEscape';
import { keyboardKeys, mouseButtons } from '../../store/buttons';
import { activate, canRemove, duplicateProfile, profileOf, renameProfile, tabOf, useRing, type RingProfile } from '../../store/ring';
import { describeLink, ringLinks } from '../../store/ringLinks';
import { exportFileName, writePackage } from '../../profilePackage';
import { AppTile } from '../device/AppProfiles';
import { DeleteProfile } from './DeleteProfile';
import { t } from '../../i18n';

/** Tabs per application with a profile dropdown. It stays open until Escape or an outside click (spec 7.2 row 6). */
export function ProfileTabs({ app, onApp, onAdd }: { app: string; onApp(a: string): void; onAdd(): void }) {
  const state = useRing();
  // A linked ring has a tab while its button or key still opens it.
  mouseButtons.use();
  keyboardKeys.use();
  const links = new Map(ringLinks().map((l) => [`link:${l}`, describeLink(l).details]));
  const apps = [...new Set(state.profiles.map(tabOf))].filter((t) => !t.startsWith('link:') || links.has(t));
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
    const tab = tabOf(gone);
    const left = profiles.some((p) => tabOf(p) === tab);
    onApp(left ? tab : '');
    setMenu(null);
    setOpen(left ? tab : null);
  };

  return (
    <div className="app-tabs ring-tabs" ref={root}>
      {apps.map((a) => {
        const linked = links.get(a);
        const label = linked ? profileOf(state, a)!.name : a || t('Global');
        return (
        <span key={a} className="ring-tab tab-wrap">
          <button className={linked ? 'tab linked' : 'tab'} aria-label={label} title={linked ? `${label}: ${linked}` : label} aria-current={app === a} onClick={() => { onApp(a); close(); }}>
            {linked ? label : a ? <AppTile name={a} /> : Icons.grid}
          </button>
          {/* The same hover cross as the mouse and keyboard tabs; it deletes the profile in use. */}
          {a && <button className="remove" aria-label={t('Delete {name}', { name: profileOf(state, a)?.name ?? '' })} title={t('Delete profile')}
            onClick={() => { close(); setDeleting(profileOf(state, a)!); }}>×</button>}
          <button className="chevron" aria-label={t('{name} profiles', { name: label })} aria-expanded={open === a}
            onClick={() => { onApp(a); setMenu(null); setOpen(open === a ? null : a); }}>▾</button>
          {open === a && (
            <div className="dropdown">
              {state.profiles.filter((p) => tabOf(p) === a).map((p) => (
                <div key={p.id} className="profile-row">
                  <button className={profileOf(state, a)?.id === p.id ? 'bare active' : 'bare'} onClick={() => { activate(p); close(); }}>
                    {profileOf(state, a)?.id === p.id ? '✓ ' : ''}{p.name}
                  </button>
                  <button className="bare" aria-label={t('Options for {name}', { name: p.name })} aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)}>⋮</button>
                  {menu === p.id && (
                    <div className="submenu">
                      <button className="bare" onClick={() => rename(p)}>{t('Rename')}</button>
                      {!linked && <button className="bare" onClick={() => { duplicateProfile(p.id); close(); }}>{t('Duplicate')}</button>}
                      <button className="bare" onClick={() => exportProfile(p)}>{t('Export')}</button>
                      <button className="bare" disabled={!linked && !canRemove(state, p)} onClick={() => { close(); setDeleting(p); }}>{t('Delete')}</button>
                    </div>
                  )}
                </div>
              ))}
              {!linked && <button className="bare" onClick={() => { close(); onAdd(); }}>+ {t('ADD PROFILE')}</button>}
            </div>
          )}
        </span>
        );
      })}
      <button className="tab" aria-label={t('Add Profile')} title={t('Add Profile')} onClick={onAdd}>{Icons.plus}</button>

      {failed && <p role="alert" className="warning">{t('The profile could not be saved there.')}</p>}

      {target && (
        <dialog ref={dialog} aria-labelledby="profile-dialog" onClose={() => setTarget(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (renameProfile(target.id, name)) setTarget(null); else setTaken(true); }}>
            <h2 id="profile-dialog">{t('Rename your Profile')}</h2>
            <p>{t('Give your profile a name.')}</p>
            <div className="field">
              <input aria-label={t('Profile name')} autoFocus value={name} onChange={(e) => { setName(e.target.value); setTaken(false); }} />
            </div>
            {taken && <p role="alert" className="warning">{t('Another profile already has this name. Choose a different one.')}</p>}
            <p>
              <button type="submit" className="primary" disabled={!name.trim()}>{t('CONFIRM')}</button>{' '}
              <button type="button" onClick={() => setTarget(null)}>{t('CANCEL')}</button>
            </p>
          </form>
        </dialog>
      )}
      {deleting && <DeleteProfile profile={deleting} onCancel={() => setDeleting(null)} onDeleted={() => deleted(deleting)} />}
    </div>
  );
}
