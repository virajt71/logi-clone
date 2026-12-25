import { useEffect, useRef, useState } from 'react';
import { deleteProfile, type RingProfile } from '../../store/ring';

/** Confirms deleting a ring profile. A failed delete keeps the dialog open, to retry or cancel. */
export function DeleteProfile({ profile, onCancel, onDeleted }: { profile: RingProfile; onCancel(): void; onDeleted(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const confirm = async () => {
    setPending(true);
    setFailed(false);
    try {
      await deleteProfile(profile.id);
      onDeleted();
    } catch {
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="delete-profile" onCancel={(e) => { if (pending) e.preventDefault(); }} onClose={onCancel}>
      <h2 id="delete-profile">Delete “{profile.name}”?</h2>
      <p>The actions on this profile’s ring will be lost.</p>
      {failed && <p role="alert" className="warning">The profile could not be deleted. Try again or cancel.</p>}
      <button autoFocus disabled={pending} onClick={onCancel}>Cancel</button>{' '}
      <button className="destructive" disabled={pending} onClick={() => void confirm()}>Delete profile</button>
    </dialog>
  );
}
