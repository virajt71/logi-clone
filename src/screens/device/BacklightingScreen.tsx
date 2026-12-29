import { useEffect, useState, type ReactNode } from 'react';
import { Radios, Slider, Toggle } from '../../components/controls';
import { Keyboard, keySpot } from '../../components/Keyboard';
import { Popover } from '../../components/Popover';
import { t } from '../../i18n';
import { DEFAULTS, DURATIONS, durationLabel, isDefault, PATTERNS, useBacklight, type Pattern } from '../../store/backlight';
import { changeBacklight as update, EFFECT_IDS, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { PickerHeader } from './ActionPicker';

type Panel = 'brightness' | 'effect' | 'power';
const TITLES: Record<Panel, string> = { brightness: 'Brightness', effect: 'Effect', power: 'Backlighting' };
/** The keys that do each thing on the keyboard itself: the two brightness keys and the light key. */
const KEYS_OF: Record<string, Panel> = { f3: 'brightness', f4: 'brightness', light: 'effect' };
/** Where each label sits across the drawing, in percent, and how far down the drawing its line reaches. */
const spot = (ids: string[]) => {
  const at = ids.map((id) => keySpot(id)!);
  return { x: at.reduce((sum, s) => sum + s.x, 0) / at.length, top: at[0]!.top };
};
const PLACES: Record<Panel, { x: number; top: number }> = {
  brightness: spot(['f3', 'f4']), effect: spot(['light']), power: { x: 94.9, top: 2 }
};

export function BacklightingScreen() {
  const b = useBacklight();
  const device = useKeyboardDevice((s) => s.keyboard?.backlight);
  const error = useKeyboardDevice((s) => s.error);
  const [open, setOpen] = useState<Panel | null>(null);
  const close = () => setOpen(null);
  // The keyboard's own keys change these without telling, so ask while the screen is open.
  useEffect(() => {
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, []);
  const patterns: readonly Pattern[] = PATTERNS.filter((p) => device?.effects.includes(EFFECT_IDS[p]));

  // Only what this keyboard can do is offered.
  const panels: Panel[] = !device ? [] : [
    ...(device.manualSupported || device.autoSupported ? ['brightness' as const] : []),
    ...(patterns.length ? ['effect' as const] : []),
    'power'
  ];
  const summary: Record<Panel, string> = {
    brightness: b.auto ? t('Auto') : t('Level {n}', { n: b.level }),
    effect: t(b.pattern),
    power: b.on ? `${t('On')} · ${durationLabel(b.duration)}` : t('Off')
  };
  const toggle = (panel: Panel) => setOpen(open === panel ? null : panel);
  const hot = (panel: Panel, anchor: boolean, className: string, key: string, style: object, legend?: ReactNode) => (
    <button key={key} data-anchor={anchor ? `light-${panel}` : undefined} data-light={panel} className={className} style={style}
      aria-label={t(TITLES[panel])} title={t(TITLES[panel])} aria-expanded={open === panel} onClick={() => toggle(panel)}>{legend}</button>
  );

  return (
    <div className="device-stage board">
      {!device && <p className="chip-warning" role="status">{t('Keyboard not connected')}</p>}
      {error && <p className="chip-warning" role="alert">{t(error)}</p>}
      <div className={device && b.on ? 'keyboard-stage light-stage lit' : 'keyboard-stage light-stage'}>
        <Keyboard render={(id, style, legend, shade) => {
          const panel = KEYS_OF[id];
          return panel && panels.includes(panel) ? hot(panel, id !== 'f4', `${shade} key hot`, id, style, legend) : null;
        }}>
          {device && hot('power', true, 'light-led', 'led', {})}
        </Keyboard>
        {panels.map((panel) => (
          <div key={panel} aria-hidden="true" className="light-lead" style={{ left: `${PLACES[panel].x}%`, height: `calc(28px + ${PLACES[panel].top}%)` }} />
        ))}
        {panels.map((panel) => (
          <button key={panel} data-anchor={`light-${panel}-label`} className="light-chip" style={{ left: `${PLACES[panel].x}%` }}
            aria-expanded={open === panel} onClick={() => toggle(panel)}>
            <strong>{t(TITLES[panel])}</strong><small>{summary[panel]}</small>
          </button>
        ))}
      </div>
      {open && panels.includes(open) && (
        <Popover below key={open} anchor={`[data-anchor=light-${open}]`} label={t(TITLES[open])} onClose={close}>
          <PickerHeader title={t(TITLES[open])} onClose={close} />
          {open === 'brightness' && (
            <>
              {!b.auto && device!.manualSupported && (
                <Slider label={t('Brightness')} value={b.level} max={device!.levels - 1} format={(v) => t('Level {n}', { n: v })} onChange={(level) => update({ level })} />
              )}
              {device!.autoSupported && <Toggle label={t('Automatic Brightness')} checked={b.auto} onChange={(auto) => update({ auto })} />}
            </>
          )}
          {open === 'effect' && <Radios name="pattern" legend="" options={patterns} value={b.pattern} onChange={(pattern) => update({ pattern })} />}
          {open === 'power' && (
            <>
              <Toggle label={t('On')} checked={b.on} onChange={(on) => update({ on })} />
              {device!.batterySavingSupported && <Toggle label={t('Battery saving mode')} checked={b.batterySaving} onChange={(batterySaving) => update({ batterySaving })} />}
              <Slider label={t('Turn off after')} value={b.duration} max={DURATIONS.length - 1} format={durationLabel}
                disabled={!b.on} onChange={(duration) => update({ duration })} />
              {!isDefault(b) && <button className="more" onClick={() => update(DEFAULTS)}>{t('Reset')}</button>}
            </>
          )}
        </Popover>
      )}
    </div>
  );
}
