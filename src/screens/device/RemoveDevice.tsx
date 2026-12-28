import { useState } from 'react';
import type { DeviceId } from '../../devices';
import { deviceOf, removeDevice, useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';
import { Confirm } from '../../components/Confirm';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';

/** Unpairs the connected mouse or keyboard from its receiver, after asking. */
export function RemoveDevice({ id }: { id: DeviceId }) {
  const device = useConnected((s) => deviceOf(s.devices, id));
  const back = useNav((s) => s.back);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const receiver = device?.connection === 'bolt' || device?.connection === 'unifying';

  const remove = async () => {
    if (!device) return;
    setBusy(true);
    const failed = await removeDevice(id, device.id);
    setBusy(false);
    setAsking(false);
    if (failed) toast(t(failed));
    else back();
  };
  const close = () => setAsking(false);

  return (
    <>
      <button className="more danger" disabled={!device || busy} onClick={() => setAsking(true)}>{t('Remove device')}</button>
      {asking && device && (receiver ? (
        <Confirm title={t('Remove {name}?', { name: device.name })} text={t('You will need to pair it again.')}
          action={t(busy ? 'Removing…' : 'Remove')} busy={busy} onConfirm={() => void remove()} onCancel={close} />
      ) : (
        // Nothing to unpair from here: Bluetooth and cable are the system's to remove.
        <Confirm title={t('Remove it in system settings')} action={t('Bluetooth settings')} onCancel={close}
          onConfirm={() => { close(); void window.deviceBridge?.openBluetooth().then((failed) => { if (failed) toast(t(failed)); }); }} />
      ))}
    </>
  );
}
