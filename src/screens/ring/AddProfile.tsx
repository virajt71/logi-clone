import { useCallback, useEffect, useState } from 'react';
import { Icons } from '../../components/art';
import { useEscape } from '../../components/useEscape';
import { refreshApps, useAppList } from '../../store/apps';
import { PackageError, readPackage, type PackagedProfile } from '../../profilePackage';
import { addProfile } from '../../store/ring';
import { AppTile } from '../device/AppProfiles';
import { t } from '../../i18n';

type Step = { at: 'cards' } | { at: 'apps' } | { at: 'template'; app: string } | { at: 'link'; profile: PackagedProfile };

/** "Add New Profile for Actions Ring" (spec 3.9). `onDone` receives the tab to show, or nothing. */
export function AddProfile({ onDone }: { onDone(app?: string): void }) {
  const [step, setStep] = useState<Step>({ at: 'cards' });
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  const back = useCallback(() => {
    if (step.at === 'cards') onDone();
    else setStep({ at: step.at === 'template' ? 'apps' : 'cards' });
  }, [step, onDone]);
  useEscape(true, back);
  const pickFile = async () => {
    setError('');
    try {
      const bytes = await window.ringBridge?.openProfile();
      if (!bytes) return; // cancelled: stay silent (spec 7.2 row 1)
      const profile = readPackage(bytes);
      setLink(profile.app ?? '');
      setStep({ at: 'link', profile });
    } catch (e) {
      setError(e instanceof PackageError ? e.message : 'The file could not be opened.');
    }
  };

  const names = useAppList().map((a) => a.name);
  useEffect(refreshApps, []);
  const found = names.filter((a) => a.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="add-profile">
      <header>
        <button className="bare" aria-label={t('Back')} onClick={back}>{Icons.back}</button>
        <button className="bare" onClick={() => onDone()}>{t('EXIT')}</button>
      </header>
      {step.at === 'cards' && (
        <>
          <h1>{t('Add New Profile for Actions Ring')}</h1>
          <div className="cards">
            <button onClick={() => { addProfile(null, 'New General Profile'); onDone(''); }}>{t('GENERAL PROFILE')} <span>→</span></button>
            <button onClick={() => setStep({ at: 'apps' })}>{t('APPLICATION PROFILE')} <span>→</span></button>
            <button onClick={() => void pickFile()}>{t('IMPORT PROFILE')} <span>→</span></button>
          </div>
          {error && <p role="alert" className="warning">{t(error)}</p>}
          <button className="link" onClick={() => onDone()}>{t('CANCEL')}</button>
        </>
      )}
      {step.at === 'apps' && (
        <>
          <h1>{t('Select application')}</h1>
          <input className="search" type="search" aria-label={t('Search applications')} placeholder={t('Search')} value={query} onChange={(e) => setQuery(e.target.value)} />
          {found.length ? (
            <div className="app-grid">
              {found.map((a) => <button key={a} onClick={() => setStep({ at: 'template', app: a })}><AppTile name={a} /> {a}</button>)}
            </div>
          ) : <p>{t('No supported applications found')}</p>}
        </>
      )}
      {step.at === 'link' && (
        <>
          <h1>{t('Select application')}</h1>
          <p>{t('Choose an application to link with this profile.')}</p>
          <select aria-label={t('Application')} value={link} onChange={(e) => setLink(e.target.value)}>
            <option value="">{t('General profile')}</option>
            {[...new Set([...names, ...(step.profile.app ? [step.profile.app] : [])])].map((a) => <option key={a}>{a}</option>)}
          </select>
          <p>
            <button className="primary" onClick={() => { addProfile(link || null, step.profile.name, step.profile.slots); onDone(link); }}>{t('CONFIRM')}</button>{' '}
            <button onClick={() => onDone()}>{t('CANCEL')}</button>
          </p>
        </>
      )}
      {step.at === 'template' && (
        <>
          <h1>{t('Choose a profile for {name}', { name: step.app })}</h1>
          <p>{t('No profiles for this app yet')}</p>
          <button className="primary" onClick={() => { addProfile(step.app, `${step.app} Profile`); onDone(step.app); }}>{t('START WITH A BLANK PROFILE')}</button>
        </>
      )}
    </div>
  );
}
