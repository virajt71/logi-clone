import { useCallback, useState } from 'react';
import { Icons } from '../../components/art';
import { Keyboard } from '../../components/Keyboard';
import { useEscape } from '../../components/useEscape';

/** Mocked hosts: nothing is switched, and the names of the other computers cannot be read. */
const COMPUTERS = ['This computer', 'Computer 2', 'Computer 3'];

export function EasySwitchScreen() {
  const [configuring, setConfiguring] = useState(false);
  const close = useCallback(() => setConfiguring(false), []);
  useEscape(configuring, close);

  if (!configuring) {
    return (
      <div className="point-scroll">
        <div className="stage-wrap">
          <div className="keyboard-stage">
            <Keyboard outlined={['switch1']}>
              <section className="switch-card" aria-labelledby="switch-title">
                <h2 id="switch-title">Easy-Switch</h2>
                <ol>
                  {COMPUTERS.map((c, i) => <li key={c} aria-current={i === 0}><span>{i + 1}</span> {c}</li>)}
                </ol>
                <button className="link" onClick={() => setConfiguring(true)}>CONFIGURE</button>
              </section>
            </Keyboard>
          </div>
        </div>
      </div>
    );
  }
  // The original hides the title and menu here, leaving only the back arrow.
  return (
    <div className="point-scroll overlay">
      <div className="stage-wrap">
        <button className="bare overlay-back" aria-label="Back to Easy-Switch" autoFocus onClick={close}>{Icons.back}</button>
        <div className="keyboard-stage"><Keyboard outlined={['switch1']} /></div>
      </div>
      <section className="panel" aria-labelledby="panel-title">
        <header><h2 id="panel-title">Easy-Switch</h2></header>
        <div className="panel-body">
          <ol className="tiles">
            {COMPUTERS.map((c, i) => (
              <li key={c} aria-current={i === 0}>
                <span className="number">{i + 1}</span>
                <span><strong>{c}</strong><small>{i === 0 ? 'Linux | Bluetooth' : 'Bluetooth'}</small></span>
              </li>
            ))}
          </ol>
          <h3>Link compatible devices</h3>
          <p>Link your mouse and other devices so they switch together when you use your keyboard's Easy-Switch keys. <strong className="accent">Learn more</strong></p>
          <h3>COMPATIBLE DEVICES</h3>
          <div className="notice">
            <strong>No compatible devices found!</strong>
            <p>We weren't able to locate any compatible devices connected to your computer. Please check they're connected and try again</p>
          </div>
        </div>
      </section>
    </div>
  );
}
