import { useEffect, useRef, useState } from 'react';
import { deleteProfile, type RingProfile } from '../../store/ring';
import { deleteLinkedRing, describeLink } from '../../store/ringLinks';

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
      <h2 id="delete-profile">Delete “{profile.name}”?</h2>
      {linked ? (
        <>
          <p>This is the ring for the {linked.details}. Its actions will be lost.</p>
          <p>This clears the Actions Ring assignment of the {linked.control.name} {linked.device === 'mouse' ? '' : 'key '}only, which goes back
            to its own function ({linked.control.defaultAction}). Other rings are not changed.</p>
        </>
      ) : <p>The actions on this profile’s ring will be lost.</p>}
      {failed && <p role="alert" className="warning">The profile could not be deleted. Try again or cancel.</p>}
      <button autoFocus disabled={pending} onClick={onCancel}>Cancel</button>{' '}
      <button className="destructive" disabled={pending} onClick={() => void confirm()}>Delete profile</button>
    </dialog>
  );
}
