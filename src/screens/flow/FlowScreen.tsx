import { useEffect, useState, } from 'react';
import { useFlow } from '../../store/flow';
import { canAddComputer } from '../../../shared/flow/types';
import { ArrangeScreens } from './ArrangeScreens';
import { RemovePeer } from './RemovePeer';
import { Sharing } from './Sharing';
import { t } from '../../i18n';

const KEYS = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
  </svg>
);

export function FlowScreen() {
  const {
    step, snapshot, connectError, search, cancel, connectPeer, confirmPairing, forget, setEnabled, arrange, keepArrangement, revertArrangement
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
        <div className="panel-card">
          <h2>{t('Pair with {name}', { name: p.peerName })}</h2>
          <p>{t('Same code there?')}</p>
          <span className="code" dir="ltr" aria-label={t('Pairing code {code}', { code: p.sas.split('').join(' ') })}>
            {p.sas.split('').map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
          </span>
          <div className="actions">
            <button className="primary" onClick={() => confirmPairing(true)}>{t('Yes')}</button>
            <button onClick={() => confirmPairing(false)}>{t('No')}</button>
          </div>
        </div>
      </section>
    );
  }

  const paired = snapshot.peers.filter((p) => p.paired);
  const found = snapshot.peers.filter((p) => !p.paired);
  const searching = step === 'searching';
  const room = canAddComputer(paired.length);

  if (!paired.length) {
    return (
      <section className="flow" aria-label="Flow" aria-busy={searching && !found.length}>
        <div className="panel-card">
          {step === 'not-found' && <h2>{t('No computers found')}</h2>}
          <div className="pair-art" aria-hidden="true">
            <span>{t('This computer')}</span><i /><span className="other">{t('Another computer')}</span>
          </div>
          {shown && <p role="alert" className="error">{t(shown)}</p>}
          {searching && !found.length && <p role="status">{t('Searching…')}</p>}
          {found.map((p) => (
            <div key={p.id} className="found">
              <span><bdi>{p.name}</bdi></span>
              <button className="primary" onClick={() => connectPeer(p.id)}>{t('Pair')}</button>
            </div>
          ))}
          {!searching && <button className="primary big" onClick={search}>{t(step === 'not-found' ? 'Try again' : 'Add computer')}</button>}
          {step !== 'welcome' && <button className="more" onClick={cancel}>{t('Cancel')}</button>}
          <p className="hint">{t('Open Tactile on the other computer, on the same network.')} {t('Press Add computer there too.')}</p>
        </div>
      </section>
    );
  }

  const { mouse, enabled } = snapshot;
  return (
    <section className="flow" aria-label="Flow">
      <div className="flow-bar">
        <Sharing />
        <button className="power" role="switch" aria-checked={enabled} aria-label="Flow" onClick={() => setEnabled(!enabled)}><span /></button>
      </div>
      <ArrangeScreens name={snapshot.name} screens={snapshot.screens} monitors={snapshot.monitors} peers={paired} enabled={enabled} arranging={snapshot.arranging}
        onArrange={arrange} onKeep={keepArrangement} onRevert={revertArrangement}
        notice={shown ? (
          <div className="status warn" role="alert">
            {t(shown)}
            <button className="icon" aria-label={t('Dismiss')} onClick={() => setDismissed(shown)}>✕</button>
          </div>
        ) : undefined} />
      <div className="flow-peers">
        {paired.map((p) => (
          <article key={p.id} className="peer-chip" aria-label={p.name}>
            <span className={p.connected ? 'dot-on' : 'dot-off'} title={t(p.connected ? 'Connected' : 'Offline')} />
            <strong><bdi>{p.name}</bdi></strong>
            {p.connected && p.keyboard === 'follows' && <span title={t('Keyboard follows the mouse')}>{KEYS}</span>}
            {p.connected && mouse && p.host === null && <small>{t('Press Easy-Switch to it once')}</small>}
            {!p.connected && <button className="pill" onClick={() => connectPeer(p.id)}>{t('Try now')}</button>}
            <RemovePeer name={p.name} onRemove={() => forget(p.id)} />
          </article>
        ))}
        {room && found.map((p) => (
          <article key={p.id} className="peer-chip" aria-label={p.name}>
            <strong><bdi>{p.name}</bdi></strong>
            <button className="primary" onClick={() => connectPeer(p.id)}>{t('Pair')}</button>
          </article>
        ))}
        {room && <button className="peer-chip add" onClick={searching ? cancel : search}>{searching ? t('Stop searching') : `+ ${t('Add computer')}`}</button>}
      </div>
    </section>
  );
}
