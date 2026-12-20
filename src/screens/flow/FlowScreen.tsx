import { useFlow } from '../../store/flow';

/** Strings from spec 3.11 (observed). */
export function FlowScreen() {
  const { step, setupFlow, continueFromConnect, tryAgain, cancel } = useFlow();

  if (step === 'welcome') {
    return (
      <section className="flow" aria-labelledby="t">
        <h1 id="t">Welcome to Logi Flow</h1>
        <p>Control multiple computers with one mouse.</p>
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
            <li>Install Options+</li>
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
    return (
      <section className="flow" aria-labelledby="t" aria-busy="true">
        <h1 id="t">Searching for computers</h1>
        <div className="box" role="status">Searching… This process may take up to a minute</div>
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
