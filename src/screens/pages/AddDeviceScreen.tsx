import { useEffect, useState } from 'react';
import { useNav } from '../../store/nav';

const TILES = [
  { name: 'Logi Bolt USB-A receiver', detail: 'MX Mechanical' },
  { name: 'Logi Unifying receiver', detail: 'MX Master 3' },
  { name: 'Bluetooth', detail: '' }
];

/** Pairing wizard (spec 3.3). Mocked: nothing is searched, so it ends in "No devices found". */
export function AddDeviceScreen({ timeoutMs = 8000 }: { timeoutMs?: number }) {
  const back = useNav((s) => s.back);
  const [step, setStep] = useState<'choose' | 'searching' | 'none'>('choose');

  useEffect(() => {
    if (step !== 'searching') return;
    const timer = setTimeout(() => setStep('none'), timeoutMs);
    return () => clearTimeout(timer);
  }, [step, timeoutMs]);

  if (step === 'choose') {
    return (
      <div className="wizard">
        <h2>Select connection type</h2>
        {TILES.map((t) => (
          <button key={t.name} className="wizard-tile" onClick={() => setStep('searching')}>
            <span><strong>{t.name}</strong>{t.detail && <small>{t.detail}</small>}</span> ›
          </button>
        ))}
        <p>To pair your device, plug in your Logi receiver or connect via Bluetooth.</p>
      </div>
    );
  }
  return (
    <div className="wizard" aria-busy={step === 'searching'}>
      <div className="wizard-bar">
        <button className="bare" aria-label="Back to connection types" onClick={() => setStep('choose')}>←</button>
        <button className="bare" aria-label="Close wizard" onClick={back}>✕</button>
      </div>
      {step === 'searching' ? <span className="spinner" aria-hidden="true" /> : <span className="wizard-warning" aria-hidden="true">⚠</span>}
      <p role="status">{step === 'searching' ? 'Searching devices…' : 'No devices found'}</p>
      <h2>Restart your device</h2>
      <p>Turn off your device and turn it back on to connect it.</p>
      {step === 'searching'
        ? <button onClick={() => setStep('choose')}>STOP SEARCHING</button>
        : <button className="primary" onClick={() => setStep('searching')}>SEARCH AGAIN</button>}
      <small>This recreation does not search for real devices.</small>
    </div>
  );
}
