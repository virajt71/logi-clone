import { useEffect, useState } from 'react';
import { Toggle } from '../../components/controls';
import { Block } from '../../components/settings';
import type { DeviceId } from '../../devices';
import { DISABLEABLE_KEYS } from '../../../shared/catalog/keyboard';
import { update, useDeviceSettings } from '../../store/deviceSettings';
import { changeDisabledKeys, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { RemoveDevice } from './RemoveDevice';
import { ResetDevice } from './ResetDevice';
import { isWindows } from '../../platform';
import { t } from '../../i18n';

/** One scrolling page per device: GENERAL and OTHER, with ABOUT for the keyboard's serial number. */
export function DeviceSettingsScreen({ id }: { id: DeviceId }) {
  const s = useDeviceSettings();
  const [copied, setCopied] = useState(false);
  const serial = useKeyboardDevice((k) => k.keyboard?.serial);
  const keyboard = useKeyboardDevice((k) => k.keyboard);
  // What the keyboard says is off (null until read), and a change still on its way to it.
  const off = keyboard?.disabled ?? null;
  const can = keyboard?.disableable ?? [];
  const wanted = useKeyboardDevice((k) => k.wantedKeys);
  const keysError = useKeyboardDevice((k) => k.keysError);
  const isOff = (key: string, label: string) => off !== null && can.includes(key) ? off.includes(key) : s.disabledKeys.includes(label);

  // Asked again while open: a keyboard that was asleep is shown, and given its setting, once it answers.
  useEffect(() => {
    if (id !== 'keyboard') return;
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, [id]);

  return (
    <div className="device-settings">
      {id === 'keyboard' && (
        <section aria-labelledby="about">
          <h2 id="about">{t('ABOUT')}</h2>
          <Block title={t('Serial number: {serial}', { serial: serial ?? t('Unavailable') })}>
            <button className="link" disabled={!serial}
              onClick={() => { void navigator.clipboard.writeText(serial!).then(() => setCopied(true)); }}>
              {t(copied ? 'COPIED' : 'COPY')}
            </button>
          </Block>
        </section>
      )}

      <section aria-labelledby="general">
        <h2 id="general">{t('GENERAL')}</h2>
        {id === 'mouse' ? (
          <Toggle label={t('Swap left/right buttons')} checked={s.swapButtons} onChange={(swapButtons) => update({ swapButtons })} />
        ) : (
          <>
            <Toggle label={t('Always keep the keyboard in {os} layout', { os: isWindows ? 'Windows' : 'Linux' })} checked={s.windowsLayout}
              onChange={(windowsLayout) => update({ windowsLayout })} />
            <Toggle label={t('Use F1, F2, etc. keys as standard function keys')} checked={s.standardFKeys}
              onChange={(standardFKeys) => update({ standardFKeys })} />
            <p>{t('Press Fn + Esc to toggle this setting anytime.')}</p>
            <Block title={t('Disabled keys')} text={t('Check the keys you want to disable.')}>
              {Object.entries(DISABLEABLE_KEYS).map(([key, label]) => {
                const supported = can.includes(key);
                const shown = isOff(key, label);
                const checked = wanted && supported ? wanted.includes(label) : shown;
                return (
                  <label key={key} className="check">
                    <input type="checkbox" disabled={off === null || !supported} checked={checked}
                      onChange={(e) => {
                        const now = wanted ?? Object.entries(DISABLEABLE_KEYS).filter(([k, l]) => isOff(k, l)).map(([, l]) => l);
                        void changeDisabledKeys(e.target.checked ? [...now, label] : now.filter((l) => l !== label));
                      }} />
                    {t(label)}
                    {off !== null && !supported && ` ${t('(this keyboard cannot disable it)')}`}
                    {supported && checked !== shown && <span role="status" className="applying"> {t('Applying…')}</span>}
                  </label>
                );
              })}
              {off === null && <p>{t('Connect the keyboard to change these.')}</p>}
              {keysError && <p className="notice" role="alert">{t(keysError)}. {t('The boxes show what the keyboard last reported.')}</p>}
            </Block>
          </>
        )}
      </section>

      <section aria-labelledby="other">
        <h2 id="other">{t('OTHER')}</h2>
        <ResetDevice id={id} />
        <RemoveDevice id={id} />
      </section>
    </div>
  );
}
