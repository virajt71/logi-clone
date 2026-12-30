import { Slider, Toggle } from '../../components/controls';
import { t } from '../../i18n';
import { updateSpotlight, useSpotlight } from '../../store/spotlight';

/** One set of effect settings, shared by every button that has the action. */
export function SpotlightSettings() {
  const s = useSpotlight();
  return (
    <>
      <p>{t('Hold the button to show it. Double-click to switch effects.')}</p>
      <Toggle label={t('Highlight')} checked={s.highlight} disabled={s.highlight && !s.laser} onChange={(highlight) => updateSpotlight({ highlight })} />
      {s.highlight && (
        <>
          <Slider label={t('Contrast')} value={s.contrast} onChange={(contrast) => updateSpotlight({ contrast })} />
          <Slider label={t('Size')} value={s.highlightSize} onChange={(highlightSize) => updateSpotlight({ highlightSize })} />
        </>
      )}
      <Toggle label={t('Laser')} checked={s.laser} disabled={s.laser && !s.highlight} onChange={(laser) => updateSpotlight({ laser })} />
      {s.laser && (
        <>
          <Slider label={t('Color')} value={s.laserHue} max={360} format={(v) => `${v}°`} onChange={(laserHue) => updateSpotlight({ laserHue })} />
          <Slider label={t('Size')} value={s.laserSize} onChange={(laserSize) => updateSpotlight({ laserSize })} />
        </>
      )}
    </>
  );
}
