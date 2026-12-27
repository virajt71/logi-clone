import { useRef, useState } from 'react';
import { Block } from '../../components/settings';
import type { DeviceConnection } from '../../../shared/devices';
import type { DeviceId } from '../../devices';
import { deviceOf, removeDevice, useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';

/** What to do instead where there is no receiver to unpair from. */
function elsewhere(connection: DeviceConnection | null): string {
  if (connection === 'bluetooth') return 'It is connected over Bluetooth. Remove it in System Settings, under Bluetooth.';
  if (connection === 'usb') return 'It is connected by cable. Unplug it; if it is also paired over Bluetooth, remove it in System Settings, under Bluetooth.';
  return 'It is not connected through a Bolt or Unifying receiver. Remove it in your system settings.';
}

/** Unpairs the connected mouse or keyboard from its receiver, after asking. */
export function RemoveDevice({ id }: { id: DeviceId }) {
  const device = useConnected((s) => deviceOf(s.devices, id));
  const use = id === 'mouse' ? 'point' : 'type';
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
    <Block title="Remove device" text="The device will not be reconnected automatically. You will have to pair the device again to use it.">
      <button className="link" disabled={!device || busy} onClick={() => {
        setError(null);
        dialog.current?.showModal();
        // Enter must not remove anything by itself.
        cancel.current?.focus();
      }}>REMOVE DEVICE</button>
      {!device && <p>Connect the {id} to remove it.</p>}
      {error && <p className="notice" role="alert">{error}. The {id} has not been removed.</p>}
      {/* Escape must not dismiss it while the receiver is being written to. */}
      <dialog ref={dialog} className="remove" aria-labelledby="remove-title" onCancel={(e) => { if (busy) e.preventDefault(); }}>
        {receiver ? (
          <>
            <h2 id="remove-title">Remove {device?.name}?</h2>
            <p>{device?.name} stops working through its {receiver} receiver at once and will not reconnect automatically. It must be paired again before use.</p>
            <p>You can pair it again from Add device on the home screen. Have another way to {use} until you have.</p>
            <button className="primary" disabled={busy} onClick={() => void remove()}>{busy ? 'REMOVING…' : 'REMOVE'}</button>{' '}
            <button ref={cancel} disabled={busy} onClick={() => dialog.current?.close()}>CANCEL</button>
          </>
        ) : (
          <>
            <h2 id="remove-title">{device?.name} cannot be removed here</h2>
            <p>{elsewhere(device?.connection ?? null)}</p>
            {/* The keyboard's dialog is left as it was; the mouse's can also take the user there. */}
            {id === 'mouse' && device?.connection === 'bluetooth' && (
              <>
                <button className="primary" onClick={() => void window.deviceBridge?.openBluetooth().then(setError).finally(() => dialog.current?.close())}>
                  OPEN BLUETOOTH SETTINGS
                </button>{' '}
              </>
            )}
            <button onClick={() => dialog.current?.close()}>CLOSE</button>
          </>
        )}
      </dialog>
    </Block>
  );
}
