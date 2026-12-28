import { useRef } from 'react';
import { t } from '../../i18n';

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
      }}>{t('REMOVE')}</button>
      <dialog ref={dialog} aria-label={t('Remove {name}?', { name })}>
        <h2>{t('Remove {name}?', { name })}</h2>
        <p>{t('The pointer will stop at the shared edge. The mouse stays paired to both computers.')}</p>
        <p>{t('Before adding it again, remove this computer on {name} too.', { name })}</p>
        <div className="actions">
          <button ref={cancel} onClick={() => dialog.current?.close()}>{t('CANCEL')}</button>
          <button className="destructive" onClick={() => { dialog.current?.close(); onRemove(); }}>{t('REMOVE')}</button>
        </div>
      </dialog>
    </>
  );
}
