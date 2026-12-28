import { useState } from 'react';
import type { DeviceId } from '../../devices';
import { deviceOf, useConnected } from '../../store/connected';
import { restoreDefaults, useResetting } from '../../store/reset';
import { Confirm } from '../../components/Confirm';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';

/** Restore to Default for the device whose settings these are, after asking. */
export function ResetDevice({ id }: { id: DeviceId }) {
  const device = useConnected((s) => deviceOf(s.devices, id));
  const busy = useResetting((s) => s[id]) ?? false;
  const [asking, setAsking] = useState(false);

  const reset = async () => {
    setAsking(false);
    if (!device) return;
    const failures = await restoreDefaults(id, device);
    toast(failures.length ? failures.map((f) => t(f)).join(' · ') : t('Reset done'));
  };

  return (
    <>
      <button className="more" disabled={!device?.online || busy} onClick={() => setAsking(true)}>{t(busy ? 'Resetting…' : 'Restore defaults')}</button>
      {asking && <Confirm title={t('Reset {name}?', { name: device?.name ?? id })} action={t('Reset')} onConfirm={() => void reset()} onCancel={() => setAsking(false)} />}
    </>
  );
}
