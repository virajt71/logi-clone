import { useFlow } from '../../store/flow';
import { ArrangeScreens } from './ArrangeScreens';

/** Welcome, connect, searching and not-found strings are from spec 3.11 (observed); the rest are recreation extensions. */
export function FlowScreen() {
  const {
    step, snapshot, connectError, setupFlow, continueFromConnect, tryAgain, cancel, connectPeer, confirmPairing, forget,
    sending, sendMouse, placePeer
  } = useFlow();
  const error = connectError ?? snapshot.error;

  if (snapshot.pairing) {
    const p = snapshot.pairing;
    return (
      <section className="flow" aria-labelledby="t" role="dialog" aria-modal="true">
        <h1 id="t">Pair with {p.peerName}</h1>
        <p>Check that this code is also shown on {p.peerName}.</p>
        <div className="box"><span className="code" aria-label={`Pairing code ${p.sas.split('').join(' ')}`}>{p.sas}</span></div>
        <div className="actions">
          <button className="primary" onClick={() => confirmPairing(true)}>CODES MATCH</button>
          <button onClick={() => confirmPairing(false)}>DON'T MATCH</button>
        </div>
      </section>
    );
  }

  const { mouse } = snapshot;
  const list = (peers: typeof snapshot.peers) => (
    <ul className="peers">
      {peers.map((p) => (
        <li key={p.id} className="box">
          <span>{p.name}</span>{' '}
          <span className="badge">{p.connected ? 'CONNECTED' : p.paired ? 'PAIRED' : 'NEW'}</span>
          {p.connected && mouse && p.host === null && (
            <p>Switch the mouse to {p.name} once with its Easy-Switch button, then back.</p>
          )}
          {p.connected && p.host !== null && <p>Easy-Switch channel {p.host + 1}</p>}
          {p.connected && p.keyboard === 'follows' && <p>The keyboard will follow the mouse.</p>}
          {p.connected && p.keyboard === 'stays' && (
            <p role="status">
              The keyboard will stay on this computer. Press its Easy-Switch key for {p.name}, then the key to come back.
            </p>
          )}
          <div className="actions">
            {p.connected && mouse && p.host !== null && (
              <button className="primary" disabled={sending} onClick={() => sendMouse(p.id)}>SEND MOUSE</button>
            )}
            {!p.connected && <button className="primary" onClick={() => connectPeer(p.id)}>{p.paired ? 'CONNECT' : 'PAIR'}</button>}
            {p.paired && <button onClick={() => forget(p.id)}>FORGET</button>}
          </div>
        </li>
      ))}
    </ul>
  );
  const paired = snapshot.peers.filter((p) => p.paired);

  // Once a computer is paired this is the page; others still being found are listed with it.
  if (step !== 'connect' && paired.length) {
    return (
      <section className="flow" aria-labelledby="t">
        <h1 id="t">Your computers</h1>
        <p>{mouse ? `${mouse.name} is here, on channel ${mouse.host + 1}.` : 'The mouse is not connected to this computer.'}</p>
        {error && <p role="alert" className="error">{error}</p>}
        <h2>Arrange screens</h2>
        <p>Drag the other computer against any edge of your screens, at any point along it.</p>
        <ArrangeScreens screens={snapshot.screens} peers={paired} onPlace={placePeer} />
        {paired.some((p) => !p.screens) && <p>A computer's screens appear once it connects with this version of the app.</p>}
        {paired.some((p) => p.screens && !p.offset) && <p role="status">Drag it once to turn crossing on.</p>}
        <p>Push the pointer against a lit edge to move across. No click is needed; Send mouse also works.</p>
        {list(snapshot.peers)}
        <div className="actions"><button onClick={step === 'welcome' ? setupFlow : cancel}>{step === 'welcome' ? 'ADD COMPUTER' : 'DONE'}</button></div>
      </section>
    );
  }
  if (step === 'welcome') {
    return (
      <section className="flow" aria-labelledby="t">
        <h1 id="t">Welcome to Logi Flow</h1>
        <p>Control multiple computers with one mouse.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions"><button className="primary" onClick={setupFlow}>SETUP FLOW</button></div>
      </section>
    );
  }
  if (step === 'connect') {
    return (
      <section className="flow" aria-labelledby="t">
        <h1 id="t">Connect other computer(s)</h1>
        <div className="box"><span className="badge">READY</span><div>This computer</div></div>
        <div className="box"><div>Other computer(s)</div>
          <ol>
            <li>Install Logi Clone</li>
            <li>Pair mouse on different channel</li>
            <li>Connect to same network</li>
          </ol>
        </div>
        <p>Follow the above 3 steps on other computers to connect to them via Flow.</p>
        <div className="actions">
          <button className="primary" onClick={continueFromConnect}>CONTINUE</button>
          <button onClick={cancel}>CANCEL</button>
        </div>
      </section>
    );
  }
  if (step === 'searching') {
    const peers = snapshot.peers;
    return (
      <section className="flow" aria-labelledby="t" aria-busy={peers.length === 0}>
        <h1 id="t">{peers.length ? 'Computers found' : 'Searching for computers'}</h1>
        {peers.length === 0 && <div className="box" role="status">Searching… This process may take up to a minute</div>}
        {error && <p role="alert" className="error">{error}</p>}
        {list(peers)}
        <div className="actions"><button onClick={cancel}>CANCEL</button></div>
      </section>
    );
  }
  return (
    <section className="flow" aria-labelledby="t">
      <h1 id="t">No computers found. Bummer!</h1>
      <div className="box warn"><span className="badge">NOT FOUND</span>
        <p>We searched everywhere… No computers found on your network. Let's try again—follow the above steps on other computers.</p>
      </div>
      <div className="actions">
        <button className="primary" onClick={tryAgain}>TRY AGAIN</button>
        <button onClick={cancel}>CANCEL</button>
      </div>
    </section>
  );
}
