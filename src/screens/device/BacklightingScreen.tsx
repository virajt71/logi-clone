import { useCallback, useEffect, useState } from 'react';
import { Radios, Slider, Toggle } from '../../components/controls';
import { Keyboard } from '../../components/Keyboard';
import { useEscape } from '../../components/useEscape';
import { calloutLines, DEFAULTS, DURATIONS, durationLabel, isDefault, PATTERNS, useBacklight, type Pattern } from '../../store/backlight';
import { changeBacklight as update, EFFECT_IDS, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { t } from '../../i18n';

type View = 'backlighting' | 'effects';
const TITLES: Record<View, string> = { backlighting: 'Backlighting', effects: 'Backlighting Effects' };

export function BacklightingScreen() {
  const b = useBacklight();
  const [view, setView] = useState<View | null>(null);
  const close = useCallback(() => setView(null), []);
  useEscape(view !== null, close);
  const device = useKeyboardDevice((s) => s.keyboard?.backlight);
  const error = useKeyboardDevice((s) => s.error);
  // The keyboard's own keys change these without telling, so ask while the screen is open.
  useEffect(() => {
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, []);
  const patterns: readonly Pattern[] = PATTERNS.filter((p) => device?.effects.includes(EFFECT_IDS[p]));
  // Thresholds for the longer durations are approximate; the original's exact ones were not mapped.
  const seconds = DURATIONS[b.duration]!;

  return (
    <div className="point-scroll">
      <div className="stage-wrap" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) close(); }}>
        <div className="keyboard-stage">
          <div className="keyboard-callouts">
            {(['backlighting', 'effects'] as const).map((id) => (
              <button key={id} className="callout" aria-expanded={view === id} disabled={!device} onClick={() => setView(id)}>
                <strong>{t(TITLES[id])}</strong>
                {device ? calloutLines(id, b).map((line) => <span key={line}>{line}</span>) : <span>{t('Keyboard not connected')}</span>}
              </button>
            ))}
          </div>
          <div className={device && b.on ? 'hints lit' : 'hints'}><Keyboard outlined={['light', 'fn']} /></div>
        </div>
      </div>
      {view && device && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{t('Modify Settings')}</h2>
            <button className="bare" aria-label={t('Close panel')} onClick={close}>✕</button>
          </header>
          <div className="panel-body">
            {error && <p className="notice" role="alert">{t(error)}. {t('The settings shown are what the keyboard reports.')}</p>}
            {view === 'backlighting' ? (
              <>
                <Toggle label={t('Backlighting')} checked={b.on} onChange={(on) => update({ on })} />
                <p />
                <Slider label={t('Backlighting Duration')} value={b.duration} max={DURATIONS.length - 1} format={durationLabel}
                  disabled={!b.on} onChange={(duration) => update({ duration })} />
                {seconds >= 24 * 60
                  ? <p className="notice">{t("This duration may affect the length of your device's battery life.")}</p>
                  : <p>{t(seconds >= 10 * 60
                      ? 'This duration will use a moderate amount of battery life.'
                      : 'This duration optimizes power consumption for longer battery life.')}</p>}
                {device.autoSupported && <Toggle label={t('Automatic Brightness')} checked={b.auto} onChange={(auto) => update({ auto })} />}
                <p />
                {!b.auto && device.manualSupported && (
                  <>
                    <Slider label={t('MANUAL BRIGHTNESS')} value={b.level} max={device.levels - 1} format={(v) => t('Level {n}', { n: v })} onChange={(level) => update({ level })} />
                    <p className="notice">{t('Disabling automatic brightness may impact the visibility of keys in certain environments')}</p>
                  </>
                )}
                {device.batterySavingSupported && (
                  <>
                    <Toggle label={t('Battery saving mode')} checked={b.batterySaving} onChange={(batterySaving) => update({ batterySaving })} />
                    <p>{t('Automatically turns off backlighting when battery level drops below 10%.')}</p>
                  </>
                )}
              </>
            ) : (
              <>
                <h3>{t('Backlighting Effects')}</h3>
                <p>{t('Choose between different backlighting effects for your keyboard by pressing "Fn + Lightbulb" keys or choose from the list below')}</p>
                <Radios name="pattern" legend={t('PATTERN')} options={patterns} value={b.pattern} onChange={(pattern) => update({ pattern })} />
              </>
            )}
            <p className="reset-note">{t('This will restore both brightness and backlighting to defaults')}</p>
            <button disabled={isDefault(b)} onClick={() => update(DEFAULTS)}>{t('RESET BACKLIGHTING')}</button>
          </div>
        </section>
      )}
    </div>
  );
}
