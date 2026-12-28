import { useRef, useState } from 'react';
import { Block } from '../../components/settings';
import type { DeviceConnection } from '../../../shared/devices';
import type { DeviceId } from '../../devices';
import { deviceOf, removeDevice, useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';
import { t } from '../../i18n';

/** What to do instead where there is no receiver to unpair from. */
function elsewhere(connection: DeviceConnection | null): string {
  if (connection === 'bluetooth') return t('It is connected over Bluetooth. Remove it in System Settings, under Bluetooth.');
  if (connection === 'usb') return t('It is connected by cable. Unplug it; if it is also paired over Bluetooth, remove it in System Settings, under Bluetooth.');
  return t('It is not connected through a Bolt or Unifying receiver. Remove it in your system settings.');
}

/** Unpairs the connected mouse or keyboard from its receiver, after asking. */
export function RemoveDevice({ id }: { id: DeviceId }) {
  const device = useConnected((s) => deviceOf(s.devices, id));
  const back = useNav((s) => s.back);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const receiver = device?.connection === 'bolt' ? 'Bolt' : device?.connection === 'unifying' ? 'Unifying' : null;

  const remove = async () => {
    if (!device) return;
    setBusy(true);
    const failed = await removeDevice(id, device.id);
    setBusy(false);
    dialog.current?.close();
    if (failed) setError(failed);
    else back();
  };

  return (
    <Block title={t('Remove device')} text={t('The device will not be reconnected automatically. You will have to pair the device again to use it.')}>
      <button className="link" disabled={!device || busy} onClick={() => {
        setError(null);
        dialog.current?.showModal();
        // Enter must not remove anything by itself.
        cancel.current?.focus();
      }}>{t('REMOVE DEVICE')}</button>
      {!device && <p>{t(id === 'mouse' ? 'Connect the mouse to remove it.' : 'Connect the keyboard to remove it.')}</p>}
      {error && <p className="notice" role="alert">{t(error)}. {t(id === 'mouse' ? 'The mouse has not been removed.' : 'The keyboard has not been removed.')}</p>}
      {/* Escape must not dismiss it while the receiver is being written to. */}
      <dialog ref={dialog} className="remove" aria-labelledby="remove-title" onCancel={(e) => { if (busy) e.preventDefault(); }}>
        {receiver ? (
          <>
            <h2 id="remove-title">{t('Remove {name}?', { name: device?.name ?? '' })}</h2>
            <p>{t('{name} stops working through its {receiver} receiver at once and will not reconnect automatically. It must be paired again before use.', { name: device?.name ?? '', receiver })}</p>
            <p>{t(id === 'mouse' ? 'You can pair it again from Add device on the home screen. Have another way to point until you have.' : 'You can pair it again from Add device on the home screen. Have another way to type until you have.')}</p>
            <button className="primary" disabled={busy} onClick={() => void remove()}>{t(busy ? 'REMOVING…' : 'REMOVE')}</button>{' '}
            <button ref={cancel} disabled={busy} onClick={() => dialog.current?.close()}>{t('CANCEL')}</button>
          </>
        ) : (
          <>
            <h2 id="remove-title">{t('{name} cannot be removed here', { name: device?.name ?? '' })}</h2>
            <p>{elsewhere(device?.connection ?? null)}</p>
            {/* The keyboard's dialog is left as it was; the mouse's can also take the user there. */}
            {id === 'mouse' && device?.connection === 'bluetooth' && (
              <>
                <button className="primary" onClick={() => void window.deviceBridge?.openBluetooth().then(setError).finally(() => dialog.current?.close())}>
                  {t('OPEN BLUETOOTH SETTINGS')}
                </button>{' '}
              </>
            )}
            <button onClick={() => dialog.current?.close()}>{t('CLOSE')}</button>
          </>
        )}
      </dialog>
    </Block>
  );
}
