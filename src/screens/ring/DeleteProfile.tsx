import { useEffect, useRef, useState } from 'react';
import { deleteProfile, type RingProfile } from '../../store/ring';
import { deleteLinkedRing, describeLink } from '../../store/ringLinks';
import { t } from '../../i18n';

/** Confirms deleting a ring profile. A failed delete keeps the dialog open, to retry or cancel. */
export function DeleteProfile({ profile, onCancel, onDeleted }: { profile: RingProfile; onCancel(): void; onDeleted(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const linked = profile.link ? describeLink(profile.link) : null;
  useEffect(() => { dialog.current?.showModal(); }, []);

  const confirm = async () => {
    setPending(true);
    setFailed(false);
    try {
      if (profile.link) await deleteLinkedRing(profile.link);
      else await deleteProfile(profile.id);
      onDeleted();
    } catch {
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="delete-profile" onCancel={(e) => { if (pending) e.preventDefault(); }} onClose={onCancel}>
      <h2 id="delete-profile">{t('Delete “{name}”?', { name: profile.name })}</h2>
      {linked ? (
        <>
          <p>{t('This is the ring for the {details}. Its actions will be lost.', { details: linked.details })}</p>
          <p>{t(linked.device === 'mouse'
            ? 'This clears the Actions Ring assignment of the {control} only, which goes back to its own function ({action}). Other rings are not changed.'
            : 'This clears the Actions Ring assignment of the {control} key only, which goes back to its own function ({action}). Other rings are not changed.',
          { control: t(linked.control.name), action: t(linked.control.defaultAction) })}</p>
        </>
      ) : <p>{t('The actions on this profile’s ring will be lost.')}</p>}
      {failed && <p role="alert" className="warning">{t('The profile could not be deleted. Try again or cancel.')}</p>}
      <button autoFocus disabled={pending} onClick={onCancel}>{t('Cancel')}</button>{' '}
      <button className="destructive" disabled={pending} onClick={() => void confirm()}>{t('Delete profile')}</button>
    </dialog>
  );
}
