import { useEffect } from 'react';
import type { KeyboardHost } from '../../../shared/devices';
import { Icons } from '../../components/art';
import { Keyboard, keySpot } from '../../components/Keyboard';
import { t } from '../../i18n';
import { refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';

/** A name is only ever one the keyboard gave; being paired says nothing about being switched on. */
export function hostLabel(host: KeyboardHost): string {
  if (!host.paired) return t('Not paired');
  return host.name ?? t('Paired, name unavailable');
}

/** How a channel is linked, under the names the keyboard reports. */
const LINKS: Record<string, { name: string; icon: keyof typeof Icons }> = {
  Bolt: { name: 'Logi Bolt', icon: 'bolt' }, Unifying: { name: 'Unifying', icon: 'unifying' },
  Bluetooth: { name: 'Bluetooth', icon: 'bluetooth' }, USB: { name: 'USB', icon: 'cable' }
};

export function EasySwitchScreen() {
  const hosts = useKeyboardDevice((s) => s.keyboard?.hosts);
  useEffect(() => refreshKeyboard(true), []);
  const channel = hosts ? hosts.findIndex((h) => h.active) : -1;
  const host = hosts?.[channel];
  const key = `switch${channel + 1}`;
  const spot = host ? keySpot(key) : null;
  const link = host?.connection ? LINKS[host.connection] : undefined;
  return (
    <div className="device-stage easy-switch">
      {!hosts && <p className="chip-warning" role="status">{t('Keyboard not connected')}</p>}
      <div className="keyboard-stage compact">
        {host && spot && (
          <>
            <div className="host-tag" style={{ left: `${spot.x}%` }}>
              {link && Icons[link.icon]}
              <span>
                <strong>{hostLabel(host)}</strong>
                <small>{[t('Channel {n}', { n: channel + 1 }), link?.name].filter(Boolean).join(' · ')}</small>
              </span>
            </div>
            <div className="host-lead" aria-hidden="true" style={{ left: `${spot.x}%`, height: `calc(36px + ${spot.top}%)` }} />
          </>
        )}
        <Keyboard render={(id, style, legend, shade) => spot && id === key
          ? <span key={id} className={`${shade} on`} style={style}>{legend}</span> : null} />
      </div>
      {hosts && (
        <ol className="channels">
          {hosts.map((h, i) => (
            <li key={i} aria-current={h.active}>
              <strong>{i + 1}</strong>
              <span>
                {hostLabel(h)}
                <small>{h.active ? t('Connected') : h.connection && LINKS[h.connection]?.name}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
