import { useCallback, useRef, useState } from 'react';
import { Keyboard } from '../../components/Keyboard';
import { useEscape } from '../../components/useEscape';
import { KEYS } from '../../../shared/catalog/keyboard';
import { calloutLines, GLOBAL, keyboardKeys } from '../../store/buttons';
import { useKeyboardDevice } from '../../store/keyboardDevice';
import { useReturnedPlace } from '../../store/ringReturn';
import { ActionsPanel } from './ActionsPanel';
import { AppTabs, SelectApplications } from './AppProfiles';
import { t } from '../../i18n';

export function KeysScreen() {
  const state = keyboardKeys.use();
  const returned = useReturnedPlace('keyboard');
  const [profile, setProfile] = useState(returned?.profile ?? GLOBAL);
  const [panel, setPanel] = useState<string | null>(returned?.control ?? null);
  const [ticked, setTicked] = useState<string[]>([]);
  const done = useRef<HTMLDialogElement>(null);
  const control = KEYS.find((k) => k.id === panel);
  const close = useCallback(() => { setPanel(null); setTicked([]); }, []);
  useEscape(panel !== null, close);
  const remappable = useKeyboardDevice((s) => s.keyboard?.remappable);

  return (
    <div className="point-scroll">
      <div className="stage-wrap tabbed">
        <AppTabs store={keyboardKeys} profile={profile} preview={ticked} adding={panel === 'apps'} onAdd={() => setPanel('apps')}
          onSelect={(p) => { setProfile(p); close(); }} />
        <div className="keyboard-stage">
          <p className="key-label" aria-live="polite">
            {control && <><strong>{calloutLines(keyboardKeys.assignmentOf(state, profile, control.id)).map((l) => t(l)).join(' · ')}</strong> {t(control.name)}</>}
          </p>
          <Keyboard render={(id, style, legend, shade) => {
            const k = KEYS.find((c) => c.id === id);
            if (!k) return null;
            const label = `${t(k.name)}: ${calloutLines(keyboardKeys.assignmentOf(state, profile, id)).map((l) => t(l)).join(' · ')}`;
            // Without a keyboard, assignments can still be prepared.
            const fixed = remappable !== undefined && !remappable.includes(id);
            return (
              <button key={id} className={`${shade} key`} style={style} aria-label={label} aria-pressed={panel === id}
                title={fixed ? t('{name} cannot be remapped on this keyboard', { name: t(k.name) }) : label} disabled={fixed}
                onClick={() => { setTicked([]); setPanel(id); }}>{legend}</button>
            );
          }} />
        </div>
      </div>
      {panel && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{t(control ? 'Actions' : 'Select Applications')}</h2>
            <button className="bare" aria-label={t('Close panel')} onClick={close}>✕</button>
          </header>
          <div className="panel-body">
            {control
              ? <ActionsPanel key={`${profile}-${control.id}`} store={keyboardKeys} control={control} profile={profile} />
              : <SelectApplications store={keyboardKeys} ticked={ticked} onTick={setTicked} onDiscard={close}
                  onConfirm={() => { keyboardKeys.addApps(ticked); close(); done.current?.showModal(); }} />}
          </div>
        </section>
      )}
      <dialog ref={done} aria-labelledby="done-title">
        <h2 id="done-title">{t('Device configured')}</h2>
        <p>{t('Success! You can now customize the buttons for the added applications.')}</p>
        <form method="dialog"><button className="primary">{t('CONTINUE')}</button></form>
      </dialog>
    </div>
  );
}
