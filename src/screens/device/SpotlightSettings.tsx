import type { CSSProperties } from 'react';
import { Slider, Toggle } from '../../components/controls';
import { t } from '../../i18n';
import { resetSpotlightSliders, updateSpotlight, useSpotlight } from '../../store/spotlight';

/** The whole colour spectrum to choose from; the dot and the thumb show the colour chosen. */
function ColourSlider({ label, hue, onChange }: { label: string; hue: number; onChange(hue: number): void }) {
  const colour = { '--colour': `hsl(${hue} 100% 50%)` } as CSSProperties;
  return (
    <label className="slider spectrum" style={colour}>
      <span><span>{label}</span><span className="swatch" /></span>
      <input type="range" min={0} max={360} step={1} value={hue} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** One set of effect settings, shared by every button that has the action. Only one effect is on at a time. */
export function SpotlightSettings() {
  const s = useSpotlight();
  const highlight = s.effect === 'highlight';
  return (
    <>
      <p>{t('Hold the button to show it.')}</p>
      <Toggle label={t('Highlight')} checked={highlight} onChange={(on) => updateSpotlight({ effect: on ? 'highlight' : 'laser' })} />
      {highlight && (
        <>
          <Slider label={t('Contrast')} value={s.contrast} onChange={(contrast) => updateSpotlight({ contrast })} />
          <Slider label={t('Size')} value={s.highlightSize} onChange={(highlightSize) => updateSpotlight({ highlightSize })} />
        </>
      )}
      <Toggle label={t('Laser')} checked={!highlight} onChange={(on) => updateSpotlight({ effect: on ? 'laser' : 'highlight' })} />
      {!highlight && (
        <>
          <ColourSlider label={t('Color')} hue={s.laserHue} onChange={(laserHue) => updateSpotlight({ laserHue })} />
          <Slider label={t('Size')} value={s.laserSize} onChange={(laserSize) => updateSpotlight({ laserSize })} />
        </>
      )}
      <button className="more" onClick={resetSpotlightSliders}>{t('Reset')}</button>
    </>
  );
}
