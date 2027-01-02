import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pairing, Receiver, ReceiverKind } from '../../../shared/devices';
import { Icons } from '../../components/art';
import { useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';
import { endPairing, startPairing, usePairing } from '../../store/pairing';
import { t } from '../../i18n';
import { isMac } from '../../platform';

const RECEIVERS: Record<ReceiverKind, { name: string; icon: ReactNode }> = {
  bolt: { name: 'Logi Bolt', icon: Icons.bolt },
  unifying: { name: 'Logitech Unifying', icon: Icons.unifying }
};

/** Add Device: pair through a receiver that is plugged in, or hand over to the system for Bluetooth. */
export function AddDeviceScreen() {
  const receivers = usePairing((s) => s.receivers);
  const [chosen, setChosen] = useState<Receiver | 'bluetooth' | null>(null);

  // Leaving the screen closes the receiver's pairing window.
  useEffect(() => endPairing, []);

  const choose = () => { endPairing(); setChosen(null); };

  if (chosen === 'bluetooth') return <Bluetooth onBack={choose} />;
  if (chosen) return <ReceiverPairing receiver={chosen} onBack={choose} />;
  return (
    <div className="wizard">
      <div className="tiles-row">
        {receivers.map((r) => (
          <button key={r.id} className="wizard-tile" disabled={!r.accessible} onClick={() => { setChosen(r); void startPairing(r.id); }}>
            <span className="tile-icon">{RECEIVERS[r.kind].icon}</span>
            <strong>{RECEIVERS[r.kind].name}</strong>
            <small>{t(r.accessible ? 'Plugged in' : 'No permission')}</small>
          </button>
        ))}
        <button className="wizard-tile" onClick={() => setChosen('bluetooth')}>
          <span className="tile-icon">{Icons.bluetooth}</span>
          <strong>Bluetooth</strong>
          <small>{t('System settings')}</small>
        </button>
      </div>
      {/* On macOS the home screen says where to allow it. */}
      {!isMac && receivers.some((r) => !r.accessible) && <p className="chip-warning" role="alert">{t(navigator.userAgent.includes('Windows') ? 'Close other mouse software, then replug the receiver.' : 'Reinstall the udev rule, then replug the receiver.')}</p>}
      {receivers.length === 0 && <p className="hint">{t('No receiver plugged in')}</p>}
    </div>
  );
}

function Stage({ icon, title, busy, children, actions }:
  { icon: ReactNode; title: string; busy?: boolean; children?: ReactNode; actions: ReactNode }) {
  return (
    <div className="wizard pairing-stage" aria-busy={busy}>
      <span className={busy ? 'stage-icon busy' : 'stage-icon'} aria-hidden="true">{icon}</span>
      <h2 role="status">{title}</h2>
      {children}
      <div className="actions">{actions}</div>
    </div>
  );
}

function ReceiverPairing({ receiver, onBack }: { receiver: Receiver; onBack(): void }) {
  const pairing = usePairing((s) => s.pairing);
  const home = useNav((s) => s.back);
  const { icon } = RECEIVERS[receiver.kind];
  // A cancelled pairing clears itself; there is nothing left to show for it.
  const shown = useRef(false);
  useEffect(() => {
    if (pairing) shown.current = true;
    else if (shown.current) onBack();
  }, [pairing, onBack]);
  if (!pairing) return null;

  const cancel = <button onClick={onBack}>{t('CANCEL')}</button>;
  const retry = (
    <>
      <button className="primary" onClick={() => void startPairing(receiver.id)}>{t('TRY AGAIN')}</button>
      <button onClick={onBack}>{t('BACK')}</button>
    </>
  );
  switch (pairing.state) {
    case 'searching':
      // A Unifying receiver hears a device as it is switched on; the others want it blinking.
      return <Stage icon={icon} title={t(receiver.kind === 'unifying' ? 'Switch the device off, then on' : 'Hold Easy-Switch until it blinks')} busy actions={cancel} />;
    case 'found':
      return <Stage icon={icon} title={t('Pairing {name}…', { name: pairing.name })} busy actions={cancel}></Stage>;
    case 'passkey':
      return (
        <Stage icon={icon} title={t('Confirm {name}', { name: pairing.name })} actions={cancel}>
          <Passkey pairing={pairing} />
        </Stage>
      );
    case 'success':
      return (
        <Stage icon={Icons.check} title={t('{name} is paired', { name: pairing.name })}
          actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('ADD ANOTHER')}</button></>}>
        </Stage>
      );
    case 'timeout':
      return receiver.kind === 'unifying' ? (
        <Stage icon="!" title={t('The receiver heard no new device')} actions={retry}>
        </Stage>
      ) : (
        <Stage icon="!" title={t('No device was paired')} actions={retry}>
        </Stage>
      );
    case 'existing':
      return (
        <Stage icon={icon} title={t('{name} is already paired', { name: pairing.name })}
          actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('BACK')}</button></>}>
        </Stage>
      );
    case 'failed':
      return <Stage icon="!" title={t('Pairing failed')} actions={retry}><p role="alert">{t(pairing.error)}</p></Stage>;
    case 'cancelled':
      return null;
  }
}

function Passkey({ pairing }: { pairing: Extract<Pairing, { state: 'passkey' }> }) {
  if (!pairing.clicks) {
    return (
      <>
        <p>{t('Type this, then press Enter')}</p>
        <p className="passkey" dir="ltr">{pairing.passkey}</p>
      </>
    );
  }
  return (
    <>
      <p>{t('Click these, then both buttons together')}</p>
      <ol className="clicks">{pairing.clicks.map((c, i) => <li key={i} className={c}>{t(c === 'left' ? 'Left' : 'Right')}</li>)}</ol>
    </>
  );
}

function Bluetooth({ onBack }: { onBack(): void }) {
  const home = useNav((s) => s.back);
  const devices = useConnected((s) => s.devices);
  const [error, setError] = useState<string | null>(null);
  // What was already connected this way does not count as newly added.
  const before = useRef(new Set(devices.filter((d) => d.online && d.connection === 'bluetooth').map((d) => d.id)));
  const added = devices.find((d) => d.online && d.connection === 'bluetooth' && !before.current.has(d.id));

  const open = () => {
    setError(null);
    const asked = window.deviceBridge?.openBluetooth() ?? Promise.resolve('Bluetooth settings cannot be opened from here');
    void asked.then(setError, () => setError('Bluetooth settings could not be opened'));
  };
  useEffect(open, []);

  if (added) {
    return (
      <Stage icon={Icons.check} title={t('{name} is connected', { name: added.name })}
        actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('ADD ANOTHER')}</button></>}>
      </Stage>
    );
  }
  return (
    <Stage icon={Icons.bluetooth} title={t(error ? 'Open Bluetooth settings yourself' : 'Waiting for your device…')} busy={!error}
      actions={<><button className="primary" onClick={open}>{t('OPEN BLUETOOTH SETTINGS')}</button><button onClick={onBack}>{t('BACK')}</button></>}>
      {error
        ? <p className="notice" role="alert">{t(error)}</p>
        : null}
    </Stage>
  );
}
