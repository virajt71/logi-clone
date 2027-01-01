import { useEffect } from 'react';
import { Toggle } from '../../components/controls';
import type { DeviceId } from '../../devices';
import { DISABLEABLE_KEYS } from '../../../shared/catalog/keyboard';
import { update, useDeviceSettings } from '../../store/deviceSettings';
import { changeDisabledKeys, changeKeyboardOption, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { RemoveDevice } from './RemoveDevice';
import { ResetDevice } from './ResetDevice';
import { isMac, isWindows } from '../../platform';
import { Line } from '../../components/Card';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';

/** What the gear opens: the device's few settings, a line each, then reset and remove. */
export function DeviceSettings({ id }: { id: DeviceId }) {
  const s = useDeviceSettings();
  const serial = useKeyboardDevice((k) => k.keyboard?.serial);
  const keyboard = useKeyboardDevice((k) => k.keyboard);
  // What the keyboard says is off (null until read), and a change still on its way to it.
  const off = keyboard?.disabled ?? null;
  const can = keyboard?.disableable ?? [];
  const wanted = useKeyboardDevice((k) => k.wantedKeys);
  const keysError = useKeyboardDevice((k) => k.keysError);
  const option = useKeyboardDevice((k) => k.wantedOption);
  const fnKeys = keyboard?.standardFKeys ?? null;
  const layout = keyboard?.osLayout ?? null;
  const isOff = (key: string, label: string) => off !== null && can.includes(key) ? off.includes(key) : s.disabledKeys.includes(label);

  // Asked again while open: a keyboard that was asleep is shown, and given its setting, once it answers.
  useEffect(() => {
    if (id !== 'keyboard') return;
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, [id]);

  const keyToggle = (label: string, on: boolean) => {
    const now = wanted ?? Object.entries(DISABLEABLE_KEYS).filter(([k, l]) => isOff(k, l)).map(([, l]) => l);
    void changeDisabledKeys(on ? [...now, label] : now.filter((l) => l !== label));
  };

  return (
    <div className="settings-list">
      {id === 'mouse' ? (
        <div className="settings-group">
          <Toggle label={t('Swap left/right buttons')} checked={s.swapButtons} onChange={(swapButtons) => update({ swapButtons })} />
        </div>
      ) : (
        <>
          <section>
            <h3>{t('Keys')}</h3>
            <div className="settings-group">
              <Toggle label={t('Standard F keys')} hint={t('F1–F12 without holding Fn')} checked={option?.standardFKeys ?? fnKeys ?? false}
                disabled={fnKeys === null} onChange={(standardFKeys) => void changeKeyboardOption({ standardFKeys })} />
              <Toggle label={t('{os} layout', { os: isMac ? 'Mac' : isWindows ? 'Windows' : 'Linux' })} checked={option?.osLayout ?? layout ?? false}
                disabled={layout === null} onChange={(osLayout) => void changeKeyboardOption({ osLayout })} />
            </div>
          </section>
          <section>
            <h3>{t('Disable')}</h3>
            <div className="chips">
              {Object.entries(DISABLEABLE_KEYS).map(([key, label]) => {
                const supported = can.includes(key);
                const shown = isOff(key, label);
                const checked = wanted && supported ? wanted.includes(label) : shown;
                return (
                  <button key={key} aria-pressed={checked} disabled={off === null || !supported}
                    onClick={() => keyToggle(label, !checked)}>
                    {t(label)}{supported && checked !== shown ? ' …' : ''}
                  </button>
                );
              })}
            </div>
            {keysError && <p className="chip-warning" role="alert">{t(keysError)}</p>}
          </section>
          <section>
            <h3>{t('Device')}</h3>
            <div className="settings-group">
              <Line label={<>{t('Serial number')}<small><bdi>{serial ?? t('Unavailable')}</bdi></small></>}>
                <button className="pill" disabled={!serial}
                  onClick={() => { void navigator.clipboard.writeText(serial!).then(() => toast(t('Copied'))); }}>
                  {t('Copy')}
                </button>
              </Line>
            </div>
          </section>
        </>
      )}
      <div className="settings-actions">
        <ResetDevice id={id} />
        <RemoveDevice id={id} />
      </div>
    </div>
  );
}
