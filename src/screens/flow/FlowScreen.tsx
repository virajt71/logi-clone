import { useEffect, useState, type ReactNode } from 'react';
import type { FlowPeer } from '../../../shared/flow/types';
import { useFlow } from '../../store/flow';
import { ArrangeScreens } from './ArrangeScreens';
import { RemovePeer } from './RemovePeer';
import { t } from '../../i18n';

const icon = (paths: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{paths}</svg>
);
const LAPTOP = icon(<><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></>);
const DESKTOP = icon(<><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16v4" /></>);
const MOUSE = icon(<><rect x="6" y="3" width="12" height="18" rx="6" /><path d="M12 7v4" /></>);
const KEYS = icon(<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" /></>);

function Header({ sub, children }: { sub: string; children?: ReactNode }) {
  return (
    <header>
      <div>
        <h1 id="flow-title">Flow</h1>
        <p>{sub}</p>
      </div>
      {children}
    </header>
  );
}

function Device({ glyph, label, here }: { glyph: ReactNode; label: string; here: boolean }) {
  return <span className={here ? 'device here' : 'device'}>{glyph}{label}</span>;
}

export function FlowScreen() {
  const {
    step, snapshot, connectError, search, cancel, connectPeer, confirmPairing, forget, placePeer, setEnabled
  } = useFlow();
  const error = connectError ?? snapshot.error;
  // What was dismissed stays so until there is no error any more.
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => { if (!error) setDismissed(null); }, [error]);
  const shown = error && error !== dismissed ? error : null;

  if (snapshot.pairing) {
    const p = snapshot.pairing;
    return (
      <section className="flow" aria-labelledby="flow-title" role="dialog" aria-modal="true">
        <Header sub={t('Add a computer')} />
        <div className="panel-card">
          <h2>{t('Pair with {name}', { name: p.peerName })}</h2>
          <p>{t('Check that this code is also shown on {name}.', { name: p.peerName })}</p>
          <span className="code" aria-label={t('Pairing code {code}', { code: p.sas.split('').join(' ') })}>
            {p.sas.split('').map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
          </span>
          <div className="actions">
            <button className="primary" onClick={() => confirmPairing(true)}>{t('CODES MATCH')}</button>
            <button onClick={() => confirmPairing(false)}>{t("DON'T MATCH")}</button>
          </div>
        </div>
      </section>
    );
  }

  const paired = snapshot.peers.filter((p) => p.paired);
  const found = snapshot.peers.filter((p) => !p.paired);
  const searching = step === 'searching';

  if (!paired.length) {
    return (
      <section className="flow" aria-labelledby="flow-title" aria-busy={searching && !found.length}>
        <Header sub={t('Use one mouse and keyboard on two computers')}>
          {step !== 'welcome' && <button onClick={cancel}>{t('CANCEL')}</button>}
        </Header>
        <div className="panel-card">
          {step === 'not-found' ? (
            <>
              <h2>{t('No computers found')}</h2>
              <p>{t('Check the steps below on the other computer, then try again.')}</p>
            </>
          ) : (
            <div className="pair-art" aria-hidden="true">
              <span>{t('This computer')}</span><i /><span className="other">{t('Another computer')}</span>
            </div>
          )}
          {shown && <p role="alert" className="error">{t(shown)}</p>}
          {searching && !found.length && <p role="status">{t('Searching. This can take up to a minute.')}</p>}
          {found.map((p) => (
            <div key={p.id} className="found">
              <span>{p.name}</span>
              <button className="primary" onClick={() => connectPeer(p.id)}>{t('PAIR')}</button>
            </div>
          ))}
          {!searching && <button className="primary big" onClick={search}>{t(step === 'not-found' ? 'TRY AGAIN' : 'ADD COMPUTER')}</button>}
          <ol>
            <li>1. {t('Open Logi Clone on it')}</li>
            <li>2. {t('Join the same network')}</li>
            <li>3. {t('Pair the mouse on another channel')}</li>
          </ol>
        </div>
      </section>
    );
  }

  const { mouse, keyboard, enabled } = snapshot;
  const card = (p: FlowPeer) => (
    <article key={p.id} className="flow-tile" aria-label={p.name}>
      <div className="heading">
        <h2>{DESKTOP}{p.name}</h2>
        <span className={p.connected ? 'state on' : 'state off'}>
          {p.connected ? `${t('Connected')}${p.host !== null ? ` · ${t('Channel {n}', { n: p.host + 1 })}` : ''}` : t('Offline')}
        </span>
      </div>
      <p>
        {!p.connected ? t('Check that it is awake, on this network and running Logi Clone.')
          : mouse && p.host === null ? t('Switch the mouse to {name} once with its Easy-Switch button, then back.', { name: p.name })
          : p.keyboard === 'follows' ? <>{KEYS} {t('Keyboard follows the mouse')}</>
          : null}
      </p>
      <div className="flow-row">
        {p.connected ? <span /> : <button className="primary" onClick={() => connectPeer(p.id)}>{t('TRY NOW')}</button>}
        <RemovePeer name={p.name} onRemove={() => forget(p.id)} />
      </div>
    </article>
  );

  const offline = paired.every((p) => !p.connected);
  return (
    <section className="flow" aria-labelledby="flow-title">
      <Header sub={offline ? t('Waiting for {name}', { name: paired[0]!.name }) : t('One mouse and keyboard, across your computers')}>
        <button className="power" role="switch" aria-checked={enabled} aria-label="Flow" onClick={() => setEnabled(!enabled)}>
          {t(enabled ? 'Flow is on' : 'Flow is off')}<span />
        </button>
      </Header>
      <ArrangeScreens screens={snapshot.screens} peers={paired} onPlace={placePeer} enabled={enabled}
        notice={shown ? (
          <div className="status warn" role="alert">
            {t(shown)}
            <button className="quiet" onClick={() => setDismissed(shown)}>{t('DISMISS')}</button>
          </div>
        ) : undefined} />
      <div className="flow-tiles">
        <article className="flow-tile" aria-label={t('This computer')}>
          <div className="heading">
            <h2>{LAPTOP}{t('This computer')}</h2>
            {mouse && <span className="state">{t('Channel {n}', { n: mouse.host + 1 })}</span>}
          </div>
          <div className="devices-here">
            <Device glyph={MOUSE} label={t(mouse ? 'Mouse here' : 'Mouse away')} here={Boolean(mouse)} />
            {keyboard && <Device glyph={KEYS} label={t(keyboard.here ? 'Keyboard here' : 'Keyboard away')} here={keyboard.here} />}
          </div>
          <p>{t(mouse ? 'You are controlling this one' : 'The mouse is on another computer')}</p>
        </article>
        {paired.map(card)}
        {found.map((p) => (
          <article key={p.id} className="flow-tile" aria-label={p.name}>
            <div className="heading"><h2>{DESKTOP}{p.name}</h2><span className="state">{t('New')}</span></div>
            <div className="flow-row"><button className="primary" onClick={() => connectPeer(p.id)}>{t('PAIR')}</button></div>
          </article>
        ))}
        <button className="flow-tile add" onClick={searching ? cancel : search}>
          {icon(searching ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M12 5v14M5 12h14" />)}
          {t(searching ? 'STOP SEARCHING' : 'ADD COMPUTER')}
        </button>
      </div>
    </section>
  );
}
