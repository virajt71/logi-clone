import { useState } from 'react';
import { Radios, Slider, Toggle } from '../../components/controls';
import { calloutStyle, dotStyle } from '../../components/hotspots';
import { MouseAngled, type Hotspot } from '../../components/MouseArt';
import { Popover } from '../../components/Popover';
import { t } from '../../i18n';
import { pointScrollApps, settingsOf, update, usePointScroll, type PanelId } from '../../store/pointScroll';
import { GLOBAL } from '../../store/profiles';
import { PickerHeader } from './ActionPicker';
import { AppTabs } from './AppProfiles';

const PANELS: PanelId[] = ['scroll', 'thumb', 'pointer'];
/** Which part of the drawing each group of settings belongs to, and where its callout sits. */
const PLACES: Record<PanelId, [Hotspot, 'left' | 'right']> = {
  scroll: ['wheel', 'right'], thumb: ['thumbwheel', 'left'], pointer: ['pointer', 'left']
};
const TITLES: Record<PanelId, string> = { scroll: 'Wheel', thumb: 'Thumb wheel', pointer: 'Pointer' };

export function PointScrollScreen() {
  const state = usePointScroll();
  const [profile, setProfile] = useState(GLOBAL);
  const [open, setOpen] = useState<PanelId | 'apps' | null>(null);
  const settings = settingsOf(state, profile);
  const set = (patch: Parameters<typeof update>[1]) => update(profile, patch);
  const close = () => setOpen(null);

  const speed = (value: number) => `${t('Speed')} ${value}%`;
  const summary: Record<PanelId, string> = {
    scroll: speed(settings.wheelSpeed),
    thumb: speed(settings.thumbSpeed),
    pointer: speed(settings.pointerSpeed)
  };

  return (
    <div className="device-stage">
      <AppTabs store={pointScrollApps} profile={profile} adding={open === 'apps'} onAdd={() => setOpen('apps')} onDone={close}
        onSelect={(p) => { setProfile(p); close(); }} />
      <div className="stage" dir="ltr">
        <MouseAngled />
        {PANELS.map((id) => <span key={`dot-${id}`} className="dot" style={dotStyle(PLACES[id][0])} />)}
        {PANELS.map((id) => (
          <button key={id} data-anchor={id} className="callout two-line" style={calloutStyle(...PLACES[id])} aria-expanded={open === id}
            onClick={() => setOpen(open === id ? null : id)}>
            <strong>{t(TITLES[id])}</strong><small>{summary[id]}</small>
          </button>
        ))}
      </div>
      {open && open !== 'apps' && (
        <Popover key={open} anchor={`[data-anchor=${open}]`} label={t(TITLES[open])} onClose={close}>
          <PickerHeader title={t(TITLES[open])} onClose={close} />
          {open === 'scroll' && (
            <>
              <Slider label={t('Speed')} value={settings.wheelSpeed} onChange={(wheelSpeed) => set({ wheelSpeed })} />
              <Toggle label={t('Acceleration')} checked={settings.acceleration} onChange={(acceleration) => set({ acceleration })} />
              <Radios name="scroll-direction" legend={t('Direction')} options={['Inverted', 'Standard'] as const}
                value={settings.scrollDirection} onChange={(scrollDirection) => set({ scrollDirection })} />
              <Toggle label={t('Smooth scrolling')} checked={settings.smoothScrolling} onChange={(smoothScrolling) => set({ smoothScrolling })} />
              <Toggle label="SmartShift" checked={settings.smartShift} onChange={(smartShift) => set({ smartShift })} />
              {settings.smartShift
                ? <Slider label={t('SmartShift sensitivity')} value={settings.sensitivity} onChange={(sensitivity) => set({ sensitivity })} />
                : <Radios name="scroll-mode" legend={t('Mode')} options={['Free spin', 'Ratchet'] as const}
                    value={settings.scrollMode} onChange={(scrollMode) => set({ scrollMode })} />}
            </>
          )}
          {open === 'thumb' && (
            <>
              <Radios name="thumb-direction" legend={t('Direction')} options={['Default', 'Inverted'] as const}
                value={settings.thumbDirection} onChange={(thumbDirection) => set({ thumbDirection })} />
              <Slider label={t('Speed')} value={settings.thumbSpeed} onChange={(thumbSpeed) => set({ thumbSpeed })} />
            </>
          )}
          {open === 'pointer' && <Slider label={t('Speed')} value={settings.pointerSpeed} onChange={(pointerSpeed) => set({ pointerSpeed })} />}
        </Popover>
      )}
    </div>
  );
}
