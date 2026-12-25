import { useFlow } from '../../store/flow';

/** Welcome, connect, searching and not-found strings are from spec 3.11 (observed); the rest are recreation extensions. */
export function FlowScreen() {
  const { step, snapshot, connectError, setupFlow, continueFromConnect, tryAgain, cancel, connectPeer, confirmPairing, forget } =
    useFlow();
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
        <ul className="peers">
          {peers.map((p) => (
            <li key={p.id} className="box">
              <span>{p.name}</span>{' '}
              <span className="badge">{p.connected ? 'CONNECTED' : p.paired ? 'PAIRED' : 'NEW'}</span>
              <div className="actions">
                {!p.connected && <button className="primary" onClick={() => connectPeer(p.id)}>{p.paired ? 'CONNECT' : 'PAIR'}</button>}
                {p.paired && <button onClick={() => forget(p.id)}>FORGET</button>}
              </div>
            </li>
          ))}
        </ul>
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
