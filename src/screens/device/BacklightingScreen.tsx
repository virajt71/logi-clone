import { useEffect } from 'react';
import { Radios, Slider, Toggle } from '../../components/controls';
import { DEFAULTS, DURATIONS, durationLabel, isDefault, PATTERNS, useBacklight, type Pattern } from '../../store/backlight';
import { changeBacklight as update, EFFECT_IDS, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { Keyboard } from '../../components/Keyboard';
import { t } from '../../i18n';

export function BacklightingScreen() {
  const b = useBacklight();
  const device = useKeyboardDevice((s) => s.keyboard?.backlight);
  const error = useKeyboardDevice((s) => s.error);
  // The keyboard's own keys change these without telling, so ask while the screen is open.
  useEffect(() => {
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, []);
  const patterns: readonly Pattern[] = PATTERNS.filter((p) => device?.effects.includes(EFFECT_IDS[p]));

  return (
    <div className="device-stage">
      {!device && <p className="chip-warning" role="status">{t('Keyboard not connected')}</p>}
      {error && <p className="chip-warning" role="alert">{t(error)}</p>}
      <div className={device && b.on ? 'keyboard-stage compact lit' : 'keyboard-stage compact'}>
        <Keyboard />
      </div>
      {device && (
        <section className="light-panel" aria-label={t('Backlighting')}>
          <div>
            <h2>{t('Backlighting')}</h2>
            <Toggle label={t('On')} checked={b.on} onChange={(on) => update({ on })} />
            {device.autoSupported && <Toggle label={t('Automatic Brightness')} checked={b.auto} onChange={(auto) => update({ auto })} />}
            {device.batterySavingSupported && <Toggle label={t('Battery saving mode')} checked={b.batterySaving} onChange={(batterySaving) => update({ batterySaving })} />}
            {!isDefault(b) && <button className="more" onClick={() => update(DEFAULTS)}>{t('Reset')}</button>}
          </div>
          <div>
            {!b.auto && device.manualSupported && (
              <Slider label={t('Brightness')} value={b.level} max={device.levels - 1} format={(v) => t('Level {n}', { n: v })} onChange={(level) => update({ level })} />
            )}
            <Slider label={t('Turn off after')} value={b.duration} max={DURATIONS.length - 1} format={durationLabel}
              disabled={!b.on} onChange={(duration) => update({ duration })} />
          </div>
          <div>
            <h2>{t('Effect')}</h2>
            <Radios name="pattern" legend="" options={patterns} value={b.pattern} onChange={(pattern) => update({ pattern })} />
          </div>
        </section>
      )}
    </div>
  );
}
