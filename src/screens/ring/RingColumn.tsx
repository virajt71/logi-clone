import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { Menu } from '../../components/Menu';
import { Popover } from '../../components/Popover';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';
import { exportFileName, PackageError, readPackage, type PackagedProfile, writePackage } from '../../profilePackage';
import { refreshApps, useAppList } from '../../store/apps';
import { keyboardKeys, mouseButtons } from '../../store/buttons';
import {
  activate, addProfile, canRemove, deleteProfile, duplicateProfile, profileOf, renameProfile, tabOf, useHistory, useRing, type RingProfile
} from '../../store/ring';
import { deleteLinkedRing, describeLink, ringLinks } from '../../store/ringLinks';
import { PickerHeader } from '../device/ActionPicker';
import { AppTile } from '../device/AppProfiles';
import { DEFAULT_SLOTS } from '../../../shared/catalog/ring';

/** How a ring is named in the column: the first one is just "Default" until it is renamed. */
const nameOf = (p: RingProfile) => (p.id === 'default' && !p.renamed ? t('Default') : p.name);

/** General rings, then the applications', then those of single buttons and keys. */
const order = (p: RingProfile) => (p.link ? 2 : p.app ? 1 : 0);

/** Every ring, down the right side like the profiles of the mouse and keyboard. Pressing the chosen one opens its options. */
export function RingColumn({ app, onApp }: { app: string; onApp(a: string): void }) {
  const state = useRing();
  // A linked ring is listed while its button or key still opens it.
  mouseButtons.use();
  keyboardKeys.use();
  const links = new Map(ringLinks().map((l) => [l, describeLink(l).details]));
  const shown = state.profiles.filter((p) => !p.link || links.has(p.link)).sort((a, b) => order(a) - order(b));
  const chosen = (profileOf(state, app) ?? profileOf(state, ''))?.id;
  const [open, setOpen] = useState<'menu' | 'add' | null>(null);
  const [renaming, setRenaming] = useState<RingProfile | null>(null);
  const current = shown.find((p) => p.id === chosen);
  const close = () => setOpen(null);

  const pick = (p: RingProfile) => {
    if (p.id === chosen) return setOpen(open === 'menu' ? null : 'menu');
    close();
    activate(p);
    onApp(tabOf(p));
  };

  // Deleted at once, and undone from the notice. Stay on the application while it has a ring left, else go to Global.
  const remove = async (gone: RingProfile) => {
    close();
    const before = { ring: useRing.getState(), history: useHistory.getState(), mouse: mouseButtons.use.getState(), keys: keyboardKeys.use.getState() };
    try {
      if (gone.link) await deleteLinkedRing(gone.link);
      else await deleteProfile(gone.id);
    } catch {
      return toast(t('Could not save.'));
    }
    const tab = tabOf(gone);
    onApp(useRing.getState().profiles.some((p) => tabOf(p) === tab) ? tab : '');
    toast(t('Ring deleted'), () => {
      // The ring first, so that restoring the assignment does not make a new one.
      useRing.setState(before.ring);
      mouseButtons.use.setState(before.mouse);
      keyboardKeys.use.setState(before.keys);
      useHistory.setState(before.history);
    });
  };

  return (
    <>
      <nav className="profile-tabs ring-column" aria-label={t('Actions Ring')}>
        {shown.map((p) => (
          <span key={p.id} className="tab-wrap">
            <button className="profile" data-anchor={`ring-${p.id}`} aria-current={p.id === chosen}
              title={p.link ? `${p.name}: ${links.get(p.link)}` : nameOf(p)} onClick={() => pick(p)}>
              <span className="round">{p.app ? <AppTile name={p.app} /> : p.link ? <span className="app-tile" aria-hidden="true">{p.name.charAt(0)}</span> : Icons.grid}</span>
              <small dir="auto">{nameOf(p)}</small>
            </button>
            {/* The same hover cross as the mouse and keyboard profiles. The default ring always stays. */}
            {p.id !== 'default' && (p.link || canRemove(state, p)) && (
              <button className="remove" aria-label={t('Delete {name}', { name: nameOf(p) })} title={t('Delete profile')} onClick={() => void remove(p)}>×</button>
            )}
          </span>
        ))}
        <button className="profile" data-anchor="ring-add" aria-label={t('New ring')} aria-expanded={open === 'add'} onClick={() => setOpen(open === 'add' ? null : 'add')}>
          <span className="round add">{Icons.plus}</span>
          <small>{t('Add')}</small>
        </button>
      </nav>

      {open === 'menu' && current && (
        <Popover key={current.id} anchor={`[data-anchor="ring-${current.id}"]`} label={nameOf(current)} alone onClose={close}>
          <PickerHeader title={nameOf(current)} onClose={close} />
          <div className="ring-menu">
            <button className="action-row" onClick={() => { setRenaming(current); close(); }}>{t('Rename')}</button>
            {!current.link && <button className="action-row" onClick={() => { duplicateProfile(current.id); onApp(tabOf(current)); close(); }}>{t('Duplicate')}</button>}
            <button className="action-row" onClick={() => {
              close();
              void window.ringBridge?.exportProfile(writePackage(current), exportFileName(current.name)).catch(() => toast(t('Could not save.')));
            }}>{t('Export')}</button>
          </div>
        </Popover>
      )}
      {open === 'add' && <AddRing onClose={close} onAdded={(tab) => { close(); onApp(tab); }} />}
      {renaming && <Rename profile={renaming} onDone={() => setRenaming(null)} />}
    </>
  );
}

function Rename({ profile, onDone }: { profile: RingProfile; onDone(): void }) {
  const [name, setName] = useState(nameOf(profile));
  const [taken, setTaken] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} aria-labelledby="profile-dialog" onClose={onDone}>
      <form onSubmit={(e) => { e.preventDefault(); if (renameProfile(profile.id, name)) onDone(); else setTaken(true); }}>
        <h2 id="profile-dialog">{t('Rename')}</h2>
        <div className="field">
          <input aria-label={t('Profile name')} autoFocus value={name} onChange={(e) => { setName(e.target.value); setTaken(false); }} />
        </div>
        {taken && <p role="alert" className="warning">{t('Name already used.')}</p>}
        <p>
          <button type="submit" className="primary" disabled={!name.trim()}>{t('CONFIRM')}</button>{' '}
          <button type="button" onClick={onDone}>{t('CANCEL')}</button>
        </p>
      </form>
    </dialog>
  );
}

type Step = { at: 'kind' } | { at: 'apps' } | { at: 'import'; profile: PackagedProfile };

/** A new ring: general, for an application, or from a file. It starts with the default actions. */
function AddRing({ onClose, onAdded }: { onClose(): void; onAdded(tab: string): void }) {
  const [step, setStep] = useState<Step>({ at: 'kind' });
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const apps = useAppList().map((a) => a.name);
  useEffect(refreshApps, []);
  const add = (app: string | null, fallback: string, slots = DEFAULT_SLOTS) => {
    addProfile(app, name.trim() || fallback, [...slots]);
    onAdded(app ?? '');
  };
  const pickFile = async () => {
    setError('');
    try {
      const bytes = await window.ringBridge?.openProfile();
      if (!bytes) return; // cancelled: stay silent (spec 7.2 row 1)
      const profile = readPackage(bytes);
      setLink(profile.app ?? '');
      setStep({ at: 'import', profile });
    } catch (e) {
      setError(e instanceof PackageError ? e.message : 'The file could not be opened.');
    }
  };
  const found = apps.filter((a) => a.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Popover anchor="[data-anchor=ring-add]" label={t('New ring')} alone onClose={onClose}>
      <PickerHeader title={t(step.at === 'apps' ? 'Select application' : 'New ring')} onClose={onClose} />
      {step.at === 'kind' && (
        <>
          <input className="search" aria-label={t('Ring name')} placeholder={t('Ring name')} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
          <div className="ring-menu">
            <button className="action-row" onClick={() => add(null, 'Ring')}>{Icons.grid}{t('General')}</button>
            <button className="action-row" onClick={() => setStep({ at: 'apps' })}>{Icons.plus}{t('For an application')}</button>
            <button className="action-row" onClick={() => void pickFile()}>{Icons.back}{t('Import from a file')}</button>
          </div>
          {error && <p role="alert" className="chip-warning">{t(error)}</p>}
        </>
      )}
      {step.at === 'apps' && (
        <>
          <input className="search" type="search" aria-label={t('Search applications')} placeholder={t('Search')} value={query} autoFocus onChange={(e) => setQuery(e.target.value)} />
          <div className="action-list">
            {found.length === 0 && <p>{t('No supported applications found')}</p>}
            {found.map((a) => <button key={a} className="action-row" onClick={() => add(a, `${a} Profile`)}><AppTile name={a} /><bdi>{a}</bdi></button>)}
          </div>
        </>
      )}
      {step.at === 'import' && (
        <>
          <Menu label={t('Application')} options={['', ...new Set([...apps, ...(step.profile.app ? [step.profile.app] : [])])]} value={link}
            name={(a) => a || t('General profile')} onPick={setLink} />
          <button className="primary" onClick={() => add(link || null, step.profile.name, step.profile.slots)}>{t('Add')}</button>
        </>
      )}
    </Popover>
  );
}
