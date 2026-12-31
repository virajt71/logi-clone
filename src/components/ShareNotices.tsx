/** Files on their way, something waiting to be taken, and a word when something has arrived or failed. */
import { useEffect, useRef } from 'react';
import { t } from '../i18n';
import { cancelTransfer, takeShared, useShareState } from '../store/share';
import { toast } from './Toast';

export function ShareNotices() {
  const { transfers, ready, notice } = useShareState();
  // Said once, not again when the page is drawn anew.
  const said = useRef(notice?.id ?? 0);
  useEffect(() => {
    if (!notice || notice.id === said.current) return;
    said.current = notice.id;
    toast(notice.kind === 'received'
      ? t('Files from {name} are ready to paste', { name: notice.from })
      : `${t('Sharing with {name} failed', { name: notice.from })}: ${t(notice.detail)}`);
  }, [notice]);
  if (!transfers.length && !ready) return null;
  return (
    <div className="share-cards">
      {transfers.map((x) => {
        const percent = x.total ? Math.floor((x.done / x.total) * 100) : 0;
        return (
          <div key={x.id} className="share-card" role="status">
            <strong dir="auto">{x.name}</strong>
            <button className="icon" aria-label={t('Cancel')} title={t('Cancel')} onClick={() => cancelTransfer(x.id)}>✕</button>
            <progress max={100} value={percent} />
            <small>{t(x.incoming ? 'Receiving from {name}' : 'Sending to {name}', { name: x.peer })} · {percent}%</small>
          </div>
        );
      })}
      {ready && (
        <div className="share-card" role="status">
          <button className="pill primary" onClick={takeShared}>{t('Use what {name} sent', { name: ready.from })}</button>
        </div>
      )}
    </div>
  );
}
