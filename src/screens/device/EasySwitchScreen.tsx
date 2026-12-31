import { useEffect } from 'react';
import type { KeyboardHost } from '../../../shared/devices';
import { Icons } from '../../components/art';
import { Keyboard } from '../../components/Keyboard';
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
  const key = `switch${channel + 1}`;
  return (
    <div className="device-stage board easy-switch">
      {!hosts && <p className="chip-warning" role="status">{t('Keyboard not connected')}</p>}
      {hosts && (
        <ol className="channels" dir="ltr" aria-label="Easy-Switch">
          {hosts.map((h, i) => {
            const link = h.connection ? LINKS[h.connection] : undefined;
            const about = [t('Channel {n}', { n: i + 1 }), link?.name, h.active && t('Connected')].filter(Boolean).join(' · ');
            return (
              <li key={i} aria-current={h.active} className={h.paired ? undefined : 'free'} title={about}>
                <strong>{i + 1}</strong>
                <span dir="auto">{hostLabel(h)}</span>
                {link && <span className="link" role="img" aria-label={link.name}>{Icons[link.icon]}</span>}
              </li>
            );
          })}
        </ol>
      )}
      <div className="keyboard-stage">
        <Keyboard render={(id, style, legend, shade) => channel >= 0 && id === key
          ? <span key={id} className={`${shade} on`} style={style}>{legend}</span> : null} />
      </div>
    </div>
  );
}
