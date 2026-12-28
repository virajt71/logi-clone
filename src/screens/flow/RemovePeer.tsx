import { useRef } from 'react';

/** Forgetting a computer, asked first. */
export function RemovePeer({ name, onRemove }: { name: string; onRemove: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button className="quiet" onClick={() => {
        dialog.current?.showModal();
        // Enter must not remove anything by itself.
        cancel.current?.focus();
      }}>REMOVE</button>
      <dialog ref={dialog} aria-label={`Remove ${name}?`}>
        <h2>Remove {name}?</h2>
        <p>The pointer will stop at the shared edge. The mouse stays paired to both computers.</p>
        <p>Before adding it again, remove this computer on {name} too.</p>
        <div className="actions">
          <button ref={cancel} onClick={() => dialog.current?.close()}>CANCEL</button>
          <button className="destructive" onClick={() => { dialog.current?.close(); onRemove(); }}>REMOVE</button>
        </div>
      </dialog>
    </>
  );
}
