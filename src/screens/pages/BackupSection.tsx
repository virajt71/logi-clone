/** Saving the settings to a file, and putting the chosen parts of a saved file back. */
import { useEffect, useRef, useState } from 'react';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';
import { PARTS, readBackup, restoreBackup, writeBackup, type Backup, type Part } from '../../store/backup';
import { changeBacklight, changeKeyboardOption, useKeyboardDevice } from '../../store/keyboardDevice';

const NAMES: Record<Part, string> = {
  mouse: 'Mouse', keyboard: 'Keyboard', actionsRing: 'Actions Ring', smartActions: 'Smart Actions', appSettings: 'App settings'
};

function save() {
  const { device, keyboard } = useKeyboardDevice.getState();
  // What the keyboard keeps itself is known only while it is here.
  const here = device?.online ? keyboard : null;
  const options = {
    ...(typeof here?.standardFKeys === 'boolean' ? { standardFKeys: here.standardFKeys } : {}),
    ...(typeof here?.osLayout === 'boolean' ? { osLayout: here.osLayout } : {})
  };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([writeBackup(options, new Date())], { type: 'application/json' }));
  // The date where the user is, which "en-CA" writes as year-month-day.
  link.download = `logi-clone-backup-${new Date().toLocaleDateString('en-CA')}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  if (!here) toast(t('Keyboard not connected: the settings it keeps itself were not saved.'));
}

async function restore(backup: Backup, parts: Part[]) {
  restoreBackup(backup, parts);
  const keyboard = parts.includes('keyboard') ? backup.keyboard : undefined;
  if (!keyboard) return toast(t('Backup restored.'));
  if (!useKeyboardDevice.getState().device?.online) {
    return toast(t('Keyboard not connected: the settings it keeps itself were not restored.'));
  }
  // The keyboard is what its light is read from, so it has to be told, or it would put the old one back.
  changeBacklight(keyboard.backlight);
  if (Object.keys(keyboard.options).length) await changeKeyboardOption(keyboard.options);
  toast(t('Backup restored.'));
}

/** Which parts of the file to take. */
function ChooseParts({ backup, onCancel, onRestore }: { backup: Backup; onCancel(): void; onRestore(parts: Part[]): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const offered = PARTS.filter((p) => backup[p]);
  const [parts, setParts] = useState<Part[]>(offered);
  useEffect(() => { dialog.current?.showModal(); cancel.current?.focus(); }, []);
  return (
    <dialog ref={dialog} aria-label={t('Restore backup?')} onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2>{t('Restore backup?')}</h2>
      <p>{t('Your present settings will be replaced.')}</p>
      <div className="backup-parts">
        {offered.map((p) => (
          <label key={p}>
            <input type="checkbox" checked={parts.includes(p)} onChange={(e) => setParts(e.target.checked ? [...parts, p] : parts.filter((o) => o !== p))} />
            {t(NAMES[p])}
          </label>
        ))}
      </div>
      <div className="actions">
        <button ref={cancel} onClick={onCancel}>{t('Cancel')}</button>
        <button className="destructive" disabled={!parts.length} onClick={() => onRestore(parts)}>{t('Restore')}</button>
      </div>
    </dialog>
  );
}

export function BackupSection() {
  const file = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Backup | null>(null);
  const read = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      setChosen(readBackup(await picked.text()));
    } catch {
      toast(t('That file is not a backup.'));
    }
  };
  return (
    <section>
      <h3>{t('Backup')}</h3>
      <div className="backup-buttons">
        <button className="pill" onClick={save}>{t('Save backup')}</button>
        <button className="pill" onClick={() => file.current?.click()}>{t('Restore backup')}</button>
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden
        onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {chosen && <ChooseParts backup={chosen} onCancel={() => setChosen(null)} onRestore={(parts) => { setChosen(null); void restore(chosen, parts); }} />}
    </section>
  );
}
