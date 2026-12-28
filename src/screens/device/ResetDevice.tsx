import { useRef, useState } from 'react';
import { Block } from '../../components/settings';
import type { DeviceId } from '../../devices';
import { deviceOf, useConnected } from '../../store/connected';
import { restoreDefaults, useResetting } from '../../store/reset';
import { t } from '../../i18n';

const RESETS: Record<DeviceId, string> = {
  mouse: 'Button and thumb wheel assignments, pointer speed, scrolling, SmartShift, the left/right swap and this mouse’s application profiles go back to their defaults.',
  keyboard: 'Key assignments, backlighting, disabled keys, the layout and function key switches and this keyboard’s application profiles go back to their defaults.'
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
    <Block title={t('Restore to Default')} text={t('Restore this device’s settings to their defaults.')}>
      <button className="link" disabled={!device?.online || busy} onClick={() => {
        setFailures(null);
        dialog.current?.showModal();
        // Enter must not reset anything by itself.
        cancel.current?.focus();
      }}>{t('RESET TO DEFAULT SETTINGS')}</button>
      {!device?.online && <p>{t(id === 'mouse' ? 'Connect the mouse to reset it.' : 'Connect the keyboard to reset it.')}</p>}
      {busy && <p role="status">{t('Restoring defaults…')}</p>}
      {!busy && failures?.length === 0 && <p role="status">{t('{name} is back to its default settings.', { name })}</p>}
      {!busy && !!failures?.length && (
        <div className="notice" role="alert">
          <p>{t('Not everything could be reset:')}</p>
          <ul>{failures.map((f) => <li key={f}>{t(f)}</li>)}</ul>
        </div>
      )}
      <dialog ref={dialog} className="remove" aria-labelledby="reset-title">
        <h2 id="reset-title">{t('Restore {name} to its defaults?', { name })}</h2>
        <p>{t(RESETS[id])}</p>
        <p>{t('It stays paired. Your other devices and your Actions Ring profiles are not changed.')}</p>
        <button className="primary" onClick={() => void reset()}>{t('RESET')}</button>{' '}
        <button ref={cancel} onClick={() => dialog.current?.close()}>{t('CANCEL')}</button>
      </dialog>
    </Block>
  );
}
