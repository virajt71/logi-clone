import { useState } from 'react';
import { CONTROLS } from '../../../shared/catalog/buttons';
import { calloutStyle, dotStyle } from '../../components/hotspots';
import { MouseAngled, type Hotspot } from '../../components/MouseArt';
import { Popover } from '../../components/Popover';
import { t } from '../../i18n';
import { calloutLines, GLOBAL, mouseButtons, shortcutLabel } from '../../store/buttons';
import { useReturnedPlace } from '../../store/ringReturn';
import { ActionIcon } from '../ring/ActionIcon';
import { ActionPicker } from './ActionPicker';
import { AppTabs } from './AppProfiles';

/** Which part of the drawing each control is, and where its callout sits. */
const PLACES: Record<string, [Hotspot, 'left' | 'right' | 'below']> = {
  middle: ['wheel', 'right'], shift: ['shift', 'right'], forward: ['forward', 'left'],
  back: ['back', 'below'], gesture: ['gesture', 'left'], thumbwheel: ['thumbwheel', 'right']
};

export function ButtonsScreen() {
  const state = mouseButtons.use();
  const returned = useReturnedPlace('mouse');
  const [profile, setProfile] = useState(returned?.profile ?? GLOBAL);
  const [panel, setPanel] = useState<string | null>(returned?.control ?? null);
  const control = CONTROLS.find((c) => c.id === panel);
  const close = () => setPanel(null);

  return (
    <div className="device-stage">
      <AppTabs store={mouseButtons} profile={profile} adding={panel === 'apps'} onAdd={() => setPanel('apps')} onDone={close}
        onSelect={(p) => { setProfile(p); close(); }} />
      <div className="stage" dir="ltr">
        <MouseAngled />
        {CONTROLS.map((c) => <span key={`dot-${c.id}`} className="dot" style={dotStyle(PLACES[c.id]![0])} />)}
        {CONTROLS.map((c) => {
          const assignment = mouseButtons.assignmentOf(state, profile, c.id);
          const said = calloutLines(assignment);
          // The chip says only what the control does; its name is there for those who point at it.
          const label = assignment.action === 'Keyboard shortcut' && assignment.shortcut ? shortcutLabel(assignment.shortcut) : t(said[0]!);
          return (
            <button key={c.id} data-anchor={c.id} className="callout" style={calloutStyle(...PLACES[c.id]!)} aria-expanded={panel === c.id}
              title={t(c.name)} aria-label={`${t(c.name)}: ${said.map((l) => t(l)).join(' · ')}`} onClick={() => setPanel(panel === c.id ? null : c.id)}>
              <ActionIcon name={assignment.action} /><bdi>{label}</bdi>
            </button>
          );
        })}
      </div>
      {control && (
        <Popover key={`${profile}-${control.id}`} anchor={`[data-anchor=${control.id}]`} label={t(control.name)} onClose={close}>
          <ActionPicker store={mouseButtons} control={control} profile={profile} onClose={close} />
        </Popover>
      )}
    </div>
  );
}
