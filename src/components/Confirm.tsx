import { useEffect, useRef } from 'react';
import { t } from '../i18n';

/** A question with two answers. Cancel holds the focus, so that Enter removes nothing by itself. */
export function Confirm({ title, text, action, cancelText, tone = 'destructive', busy = false, onConfirm, onCancel }:
  { title: string; text?: string; action: string; cancelText?: string; tone?: 'destructive' | 'primary'; busy?: boolean; onConfirm(): void; onCancel(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { dialog.current?.showModal(); cancel.current?.focus(); }, []);
  return (
    <dialog ref={dialog} aria-label={title} onCancel={(e) => { e.preventDefault(); if (!busy) onCancel(); }}>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      <div className="actions">
        <button ref={cancel} disabled={busy} onClick={onCancel}>{cancelText ?? t('Cancel')}</button>
        <button className={tone} disabled={busy} onClick={onConfirm}>{action}</button>
      </div>
    </dialog>
  );
}
