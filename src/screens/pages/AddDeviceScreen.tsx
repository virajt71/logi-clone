import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pairing, Receiver, ReceiverKind } from '../../../shared/devices';
import { Icons } from '../../components/art';
import { useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';
import { endPairing, startPairing, usePairing } from '../../store/pairing';
import { t } from '../../i18n';

const RECEIVERS: Record<ReceiverKind, { name: string; icon: ReactNode }> = {
  bolt: { name: 'Logi Bolt', icon: Icons.bolt },
  unifying: { name: 'Logitech Unifying', icon: Icons.unifying }
};

/** What gets a device noticed. A Unifying receiver hears one as it is switched on; holding Easy-Switch until it
 * blinks starts Bluetooth and Bolt pairing instead. */
const STEPS: Record<ReceiverKind, string[]> = {
  bolt: [
    'Turn the mouse or keyboard on.',
    'Hold an Easy-Switch button, or the pairing button, until its light blinks quickly.',
    'Keep it close to the receiver.'
  ],
  unifying: [
    'Now, while this screen is waiting, switch the mouse or keyboard off.',
    'Switch it on again, close to the receiver.',
    'Holding Easy-Switch until it blinks is not enough: that is for Bluetooth and Bolt.'
  ]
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
      <h2>{t('Add a device')}</h2>
      <p className="lead">{t('Choose how the mouse or keyboard will connect.')}</p>

      <section aria-labelledby="by-receiver">
        <h3 id="by-receiver">{t('Logi receiver')}</h3>
        {receivers.map((r) => (
          <button key={r.id} className="wizard-tile" disabled={!r.accessible}
            onClick={() => { setChosen(r); void startPairing(r.id); }}>
            <span className="tile-icon">{RECEIVERS[r.kind].icon}</span>
            <span>
              <strong>{RECEIVERS[r.kind].name}</strong>
              <small>{t(r.accessible ? 'Receiver plugged in' : 'Receiver found, but it cannot be opened')}</small>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
        {receivers.some((r) => !r.accessible) && (
          <p className="notice" role="alert">
            {t('You do not have permission to use this receiver. Install Logi Clone’s udev rule (the package does), then unplug the receiver and plug it in again.')}
          </p>
        )}
        {receivers.length === 0 && (
          <p className="empty">{t('No receiver detected. Plug in a Logi Bolt or Unifying receiver and it appears here.')}</p>
        )}
      </section>

      <section aria-labelledby="by-bluetooth">
        <h3 id="by-bluetooth">Bluetooth</h3>
        <button className="wizard-tile" onClick={() => setChosen('bluetooth')}>
          <span className="tile-icon">{Icons.bluetooth}</span>
          <span>
            <strong>Bluetooth</strong>
            <small>{t('Pair in your system’s Bluetooth settings')}</small>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </section>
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
  const { name, icon } = RECEIVERS[receiver.kind];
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
      return (
        <Stage icon={icon} title={receiver.kind === 'unifying' ? t('Switch the device off, then on') : t('Searching with {name}…', { name })} busy actions={cancel}>
          <ol>{STEPS[receiver.kind].map((step) => <li key={step}>{t(step)}</li>)}</ol>
        </Stage>
      );
    case 'found':
      return <Stage icon={icon} title={t('Pairing {name}…', { name: pairing.name })} busy actions={cancel}><p>{t('Keep the device on and close by.')}</p></Stage>;
    case 'passkey':
      return (
        <Stage icon={icon} title={t('Confirm {name}', { name: pairing.name })} actions={cancel}>
          <Passkey pairing={pairing} />
        </Stage>
      );
    case 'success':
      return (
        <Stage icon={Icons.smartActions} title={t('{name} is paired', { name: pairing.name })}
          actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('ADD ANOTHER')}</button></>}>
          <p>{t('It is connected through your {name} receiver.', { name })}</p>
        </Stage>
      );
    case 'timeout':
      return receiver.kind === 'unifying' ? (
        <Stage icon="!" title={t('The receiver heard no new device')} actions={retry}>
          <p>{t('Press TRY AGAIN, then switch the device off and on with its power switch while it searches.')}</p>
          <p>{t('Holding Easy-Switch until it blinks does not reach a Unifying receiver.')}</p>
        </Stage>
      ) : (
        <Stage icon="!" title={t('No device was paired')} actions={retry}>
          <p>{t('The receiver stopped waiting. Put the device into pairing mode, then try again.')}</p>
        </Stage>
      );
    case 'existing':
      return (
        <Stage icon={icon} title={t('{name} is already paired', { name: pairing.name })}
          actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('BACK')}</button></>}>
          <p>{t('It connected through this receiver. Nothing new was paired.')}</p>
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
        <p>{t('Type this on the keyboard you are pairing, then press Enter.')}</p>
        <p className="passkey">{pairing.passkey}</p>
      </>
    );
  }
  return (
    <>
      <p>{t('Click these on the mouse you are pairing, in order, then both buttons together.')}</p>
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
      <Stage icon={Icons.smartActions} title={t('{name} is connected', { name: added.name })}
        actions={<><button className="primary" onClick={home}>{t('DONE')}</button><button onClick={onBack}>{t('ADD ANOTHER')}</button></>}>
        <p>{t('It is connected over Bluetooth.')}</p>
      </Stage>
    );
  }
  return (
    <Stage icon={Icons.bluetooth} title={t(error ? 'Open Bluetooth settings yourself' : 'Waiting for your device…')} busy={!error}
      actions={<><button className="primary" onClick={open}>{t('OPEN BLUETOOTH SETTINGS')}</button><button onClick={onBack}>{t('BACK')}</button></>}>
      {error
        ? <p className="notice" role="alert">{t(error)}. {t('Pair the device in your system’s Bluetooth settings.')}</p>
        : <p>{t('Pair and connect the device in the Bluetooth window. It shows up here by itself.')}</p>}
    </Stage>
  );
}
