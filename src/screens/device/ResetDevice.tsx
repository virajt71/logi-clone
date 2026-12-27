import { useRef, useState } from 'react';
import { Block } from '../../components/settings';
import type { DeviceId } from '../../devices';
import { deviceOf, useConnected } from '../../store/connected';
import { restoreDefaults, useResetting } from '../../store/reset';

const RESETS: Record<DeviceId, string> = {
  mouse: 'Button and thumb wheel assignments, pointer speed, scrolling, SmartShift, the left/right swap and this mouse’s application profiles',
  keyboard: 'Key assignments, backlighting, disabled keys, the layout and function key switches and this keyboard’s application profiles'
};

/** Restore to Default for the device whose Settings tab this is, after asking. */
export function ResetDevice({ id }: { id: DeviceId }) {
  const device = useConnected((s) => deviceOf(s.devices, id));
  const busy = useResetting((s) => s[id]) ?? false;
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [failures, setFailures] = useState<string[] | null>(null);
  const name = device?.name ?? id;

  const reset = async () => {
    dialog.current?.close();
    if (!device) return;
    setFailures(null);
    setFailures(await restoreDefaults(id, device));
  };

  return (
    <Block title="Restore to Default" text="Restore this device’s settings to their defaults.">
      <button className="link" disabled={!device?.online || busy} onClick={() => {
        setFailures(null);
        dialog.current?.showModal();
        // Enter must not reset anything by itself.
        cancel.current?.focus();
      }}>RESET TO DEFAULT SETTINGS</button>
      {!device?.online && <p>Connect the {id} to reset it.</p>}
      {busy && <p role="status">Restoring defaults…</p>}
      {!busy && failures?.length === 0 && <p role="status">{name} is back to its default settings.</p>}
      {!busy && !!failures?.length && (
        <div className="notice" role="alert">
          <p>Not everything could be reset:</p>
          <ul>{failures.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}
      <dialog ref={dialog} className="remove" aria-labelledby="reset-title">
        <h2 id="reset-title">Restore {name} to its defaults?</h2>
        <p>{RESETS[id]} go back to their defaults.</p>
        <p>It stays paired. Your other devices and your Actions Ring profiles are not changed.</p>
        <button className="primary" onClick={() => void reset()}>RESET</button>{' '}
        <button ref={cancel} onClick={() => dialog.current?.close()}>CANCEL</button>
      </dialog>
    </Block>
  );
}
