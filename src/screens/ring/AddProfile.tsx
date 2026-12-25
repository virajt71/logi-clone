import { useCallback, useState } from 'react';
import { Icons } from '../../components/art';
import { useEscape } from '../../components/useEscape';
import { APPS } from '../../buttonsData';
import { addProfile } from '../../store/ring';
import { AppTile } from '../device/AppProfiles';

type Step = { at: 'cards' } | { at: 'apps' } | { at: 'template'; app: string };

/** "Add New Profile for Actions Ring" (spec 3.9). `onDone` receives the tab to show, or nothing. */
export function AddProfile({ onDone }: { onDone(app?: string): void }) {
  const [step, setStep] = useState<Step>({ at: 'cards' });
  const [query, setQuery] = useState('');
  const back = useCallback(() => {
    if (step.at === 'cards') onDone();
    else setStep({ at: step.at === 'template' ? 'apps' : 'cards' });
  }, [step, onDone]);
  useEscape(true, back);
  const found = APPS.filter((a) => a.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="add-profile">
      <header>
        <button className="bare" aria-label="Back" onClick={back}>{Icons.back}</button>
        <button className="bare" onClick={() => onDone()}>EXIT</button>
      </header>
      {step.at === 'cards' && (
        <>
          <h1>Add New Profile for Actions Ring</h1>
          <div className="cards">
            <button onClick={() => { addProfile(null, 'New General Profile'); onDone(''); }}>GENERAL PROFILE <span>→</span></button>
            <button onClick={() => setStep({ at: 'apps' })}>APPLICATION PROFILE <span>→</span></button>
            <button disabled title="Profile import is not built yet">IMPORT PROFILE <span>→</span></button>
          </div>
          <button className="link" onClick={() => onDone()}>CANCEL</button>
        </>
      )}
      {step.at === 'apps' && (
        <>
          <h1>Select application</h1>
          <input className="search" type="search" aria-label="Search applications" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          {found.length ? (
            <div className="app-grid">
              {found.map((a) => <button key={a} onClick={() => setStep({ at: 'template', app: a })}><AppTile name={a} /> {a}</button>)}
            </div>
          ) : <p>No supported applications found</p>}
        </>
      )}
      {step.at === 'template' && (
        <>
          <h1>Choose a profile for {step.app}</h1>
          <p>No profiles for this app yet</p>
          <button className="primary" onClick={() => { addProfile(step.app, `${step.app} Profile`); onDone(step.app); }}>START WITH A BLANK PROFILE</button>
        </>
      )}
    </div>
  );
}
