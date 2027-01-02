import { useState } from 'react';
import { KEYS } from '../../../shared/catalog/keyboard';
import { Keyboard } from '../../components/Keyboard';
import { Popover } from '../../components/Popover';
import { t } from '../../i18n';
import { calloutLines, GLOBAL, keyboardKeys } from '../../store/buttons';
import { useKeyboardDevice } from '../../store/keyboardDevice';
import { useReturnedPlace } from '../../store/ringReturn';
import { ActionPicker } from './ActionPicker';
import { AppTabs } from './AppProfiles';

export function KeysScreen() {
  const state = keyboardKeys.use();
  const returned = useReturnedPlace('keyboard');
  const [profile, setProfile] = useState(returned?.profile ?? GLOBAL);
  const [panel, setPanel] = useState<string | null>(returned?.control ?? null);
  const control = KEYS.find((k) => k.id === panel);
  const close = () => setPanel(null);
  const remappable = useKeyboardDevice((s) => s.keyboard?.remappable);

  return (
    <div className="device-stage board keys-stage">
      <AppTabs store={keyboardKeys} profile={profile} adding={panel === 'apps'} onAdd={() => setPanel('apps')} onDone={close}
        onSelect={(p) => { setProfile(p); close(); }} />
      <div className="keyboard-stage">
        <Keyboard render={(id, style, legend, shade) => {
          const k = KEYS.find((c) => c.id === id);
          if (!k) return null;
          const assignment = keyboardKeys.assignmentOf(state, profile, id);
          const label = `${t(k.name)}: ${calloutLines(assignment).map((l) => t(l)).join(' · ')}`;
          // Without a keyboard, assignments can still be prepared.
          const fixed = remappable !== undefined && !remappable.includes(id);
          return (
            <button key={id} data-anchor={id} className={`${shade} key${assignment.action === k.defaultAction ? '' : ' changed'}`} style={style}
              aria-label={label} aria-pressed={panel === id} title={label} disabled={fixed} onClick={() => setPanel(panel === id ? null : id)}>
              {legend}
            </button>
          );
        }} />
      </div>
      {control && (
        <Popover below key={`${profile}-${control.id}`} anchor={`[data-anchor=${control.id}]`} label={t(control.name)} onClose={close}>
          <ActionPicker store={keyboardKeys} control={control} profile={profile} onClose={close} />
        </Popover>
      )}
    </div>
  );
}
