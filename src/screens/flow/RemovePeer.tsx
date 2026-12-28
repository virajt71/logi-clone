import { useState } from 'react';
import { Confirm } from '../../components/Confirm';
import { t } from '../../i18n';

/** Forgetting a computer, asked first. */
export function RemovePeer({ name, onRemove }: { name: string; onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button className="icon" aria-label={t('Remove {name}', { name })} title={t('Remove')} onClick={() => setAsking(true)}>✕</button>
      {asking && <Confirm title={t('Remove {name}?', { name })} text={t('Remove this computer there too.')} action={t('Remove')}
        onConfirm={() => { setAsking(false); onRemove(); }} onCancel={() => setAsking(false)} />}
    </>
  );
}
