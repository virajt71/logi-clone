import { useCallback, useEffect, useState } from 'react';
import { Icons } from '../../components/art';
import { Keyboard } from '../../components/Keyboard';
import { useEscape } from '../../components/useEscape';
import type { KeyboardHost } from '../../../shared/devices';
import { refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { t } from '../../i18n';

/** A name is only ever one the keyboard gave; being paired says nothing about being switched on. */
export function hostLabel(host: KeyboardHost): string {
  if (!host.paired) return t('Not paired');
  return host.name ?? t('Paired, name unavailable');
}

export function EasySwitchScreen() {
  const [configuring, setConfiguring] = useState(false);
  const close = useCallback(() => setConfiguring(false), []);
  useEscape(configuring, close);
  const hosts = useKeyboardDevice((s) => s.keyboard?.hosts);
  useEffect(() => refreshKeyboard(true), []);
  const unread = <p>{t('Pairing information is unavailable. Check that the keyboard is connected.')}</p>;

  if (!configuring) {
    return (
      <div className="point-scroll">
        <div className="stage-wrap">
          <div className="keyboard-stage">
            <Keyboard outlined={['switch1']}>
              <section className="switch-card" aria-labelledby="switch-title">
                <h2 id="switch-title">Easy-Switch</h2>
                {hosts ? (
                  <ol>
                    {hosts.map((h, i) => <li key={i} aria-current={h.active}><span>{i + 1}</span> {hostLabel(h)}</li>)}
                  </ol>
                ) : unread}
                <button className="link" onClick={() => setConfiguring(true)}>{t('CONFIGURE')}</button>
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
        <button className="bare overlay-back" aria-label={t('Back to Easy-Switch')} autoFocus onClick={close}>{Icons.back}</button>
        <div className="keyboard-stage"><Keyboard outlined={['switch1']} /></div>
      </div>
      <section className="panel" aria-labelledby="panel-title">
        <header><h2 id="panel-title">Easy-Switch</h2></header>
        <div className="panel-body">
          {hosts ? (
            <ol className="tiles">
              {hosts.map((h, i) => (
                <li key={i} aria-current={h.active}>
                  <span className="number">{i + 1}</span>
                  <span>
                    <strong>{hostLabel(h)}</strong>
                    <small>{[h.connection, h.active && t('Active channel')].filter(Boolean).join(' | ')}</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : unread}
          <h3>{t('Link compatible devices')}</h3>
          <p>{t("Link your mouse and other devices so they switch together when you use your keyboard's Easy-Switch keys.")} <strong className="accent">{t('Learn more')}</strong></p>
          <h3>{t('COMPATIBLE DEVICES')}</h3>
          <div className="notice">
            <strong>{t('No compatible devices found!')}</strong>
            <p>{t("We weren't able to locate any compatible devices connected to your computer. Please check they're connected and try again")}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
