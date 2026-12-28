import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pairing, Receiver, ReceiverKind } from '../../../shared/devices';
import { Icons } from '../../components/art';
import { useConnected } from '../../store/connected';
import { useNav } from '../../store/nav';
import { endPairing, startPairing, usePairing } from '../../store/pairing';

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
      <h2>Add a device</h2>
      <p className="lead">Choose how the mouse or keyboard will connect.</p>

      <section aria-labelledby="by-receiver">
        <h3 id="by-receiver">Logi receiver</h3>
        {receivers.map((r) => (
          <button key={r.id} className="wizard-tile" disabled={!r.accessible}
            onClick={() => { setChosen(r); void startPairing(r.id); }}>
            <span className="tile-icon">{RECEIVERS[r.kind].icon}</span>
            <span>
              <strong>{RECEIVERS[r.kind].name}</strong>
              <small>{r.accessible ? 'Receiver plugged in' : 'Receiver found, but it cannot be opened'}</small>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
        {receivers.some((r) => !r.accessible) && (
          <p className="notice" role="alert">
            You do not have permission to use this receiver. Install Logi Clone’s udev rule (the package does), then
            unplug the receiver and plug it in again.
          </p>
        )}
        {receivers.length === 0 && (
          <p className="empty">No receiver detected. Plug in a Logi Bolt or Unifying receiver and it appears here.</p>
        )}
      </section>

      <section aria-labelledby="by-bluetooth">
        <h3 id="by-bluetooth">Bluetooth</h3>
        <button className="wizard-tile" onClick={() => setChosen('bluetooth')}>
          <span className="tile-icon">{Icons.bluetooth}</span>
          <span>
            <strong>Bluetooth</strong>
            <small>Pair in your system’s Bluetooth settings</small>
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

  const cancel = <button onClick={onBack}>CANCEL</button>;
  const retry = (
    <>
      <button className="primary" onClick={() => void startPairing(receiver.id)}>TRY AGAIN</button>
      <button onClick={onBack}>BACK</button>
    </>
  );
  switch (pairing.state) {
    case 'searching':
      return (
        <Stage icon={icon} title={receiver.kind === 'unifying' ? 'Switch the device off, then on' : `Searching with ${name}…`} busy actions={cancel}>
          <ol>{STEPS[receiver.kind].map((step) => <li key={step}>{step}</li>)}</ol>
        </Stage>
      );
    case 'found':
      return <Stage icon={icon} title={`Pairing ${pairing.name}…`} busy actions={cancel}><p>Keep the device on and close by.</p></Stage>;
    case 'passkey':
      return (
        <Stage icon={icon} title={`Confirm ${pairing.name}`} actions={cancel}>
          <Passkey pairing={pairing} />
        </Stage>
      );
    case 'success':
      return (
        <Stage icon={Icons.smartActions} title={`${pairing.name} is paired`}
          actions={<><button className="primary" onClick={home}>DONE</button><button onClick={onBack}>ADD ANOTHER</button></>}>
          <p>It is connected through your {name} receiver.</p>
        </Stage>
      );
    case 'timeout':
      return receiver.kind === 'unifying' ? (
        <Stage icon="!" title="The receiver heard no new device" actions={retry}>
          <p>Press TRY AGAIN, then switch the device off and on with its power switch while it searches.</p>
          <p>Holding Easy-Switch until it blinks does not reach a Unifying receiver.</p>
        </Stage>
      ) : (
        <Stage icon="!" title="No device was paired" actions={retry}>
          <p>The receiver stopped waiting. Put the device into pairing mode, then try again.</p>
        </Stage>
      );
    case 'existing':
      return (
        <Stage icon={icon} title={`${pairing.name} is already paired`}
          actions={<><button className="primary" onClick={home}>DONE</button><button onClick={onBack}>BACK</button></>}>
          <p>It connected through this receiver. Nothing new was paired.</p>
        </Stage>
      );
    case 'failed':
      return <Stage icon="!" title="Pairing failed" actions={retry}><p role="alert">{pairing.error}</p></Stage>;
    case 'cancelled':
      return null;
  }
}

function Passkey({ pairing }: { pairing: Extract<Pairing, { state: 'passkey' }> }) {
  if (!pairing.clicks) {
    return (
      <>
        <p>Type this on the keyboard you are pairing, then press Enter.</p>
        <p className="passkey">{pairing.passkey}</p>
      </>
    );
  }
  return (
    <>
      <p>Click these on the mouse you are pairing, in order, then both buttons together.</p>
      <ol className="clicks">{pairing.clicks.map((c, i) => <li key={i} className={c}>{c === 'left' ? 'Left' : 'Right'}</li>)}</ol>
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
      <Stage icon={Icons.smartActions} title={`${added.name} is connected`}
        actions={<><button className="primary" onClick={home}>DONE</button><button onClick={onBack}>ADD ANOTHER</button></>}>
        <p>It is connected over Bluetooth.</p>
      </Stage>
    );
  }
  return (
    <Stage icon={Icons.bluetooth} title={error ? 'Open Bluetooth settings yourself' : 'Waiting for your device…'} busy={!error}
      actions={<><button className="primary" onClick={open}>OPEN BLUETOOTH SETTINGS</button><button onClick={onBack}>BACK</button></>}>
      {error
        ? <p className="notice" role="alert">{error}. Pair the device in your system’s Bluetooth settings.</p>
        : <p>Pair and connect the device in the Bluetooth window. It shows up here by itself.</p>}
    </Stage>
  );
}
