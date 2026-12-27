import { useEffect, useRef, useState } from 'react';
import { Toggle } from '../../components/controls';
import { Block } from '../../components/settings';
import { DEVICES, type DeviceId } from '../../devices';
import { DISABLEABLE_KEYS } from '../../../shared/catalog/keyboard';
import { resetDevice, update, useDeviceSettings } from '../../store/deviceSettings';
import { changeDisabledKeys, refreshKeyboard, useKeyboardDevice } from '../../store/keyboardDevice';
import { RemoveKeyboard } from './RemoveKeyboard';

/** A placeholder: the mouse's is not read. */
const MOUSE_FIRMWARE = '19.1.15';

/** One scrolling page per device: ABOUT, GENERAL, OTHER (spec 3.7, Update 27). */
export function DeviceSettingsScreen({ id }: { id: DeviceId }) {
  const s = useDeviceSettings();
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const restore = useRef<HTMLDialogElement>(null);
  const reset = useRef<HTMLDialogElement>(null);
  const name = DEVICES[id].name;
  const serial = useKeyboardDevice((k) => k.keyboard?.serial);
  const keyboard = useKeyboardDevice((k) => k.keyboard);
  // What the keyboard says is off (null until read), and a change still on its way to it.
  const off = keyboard?.disabled ?? null;
  const can = keyboard?.disableable ?? [];
  const wanted = useKeyboardDevice((k) => k.wantedKeys);
  const keysError = useKeyboardDevice((k) => k.keysError);
  const isOff = (key: string, label: string) => off !== null && can.includes(key) ? off.includes(key) : s.disabledKeys.includes(label);

  // Asked again while open: a keyboard that was asleep is shown, and given its setting, once it answers.
  useEffect(() => {
    if (id !== 'keyboard') return;
    refreshKeyboard();
    const timer = setInterval(() => refreshKeyboard(), 4000);
    return () => clearInterval(timer);
  }, [id]);

  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => setChecking(false), 1000);
    return () => clearTimeout(timer);
  }, [checking]);

  return (
    <div className="device-settings">
      <section aria-labelledby="about">
        <h2 id="about">ABOUT</h2>
        {id === 'keyboard' ? (
          <Block title={`Serial number: ${serial ?? 'Unavailable'}`}>
            <button className="link" disabled={!serial}
              onClick={() => { void navigator.clipboard.writeText(serial!).then(() => setCopied(true)); }}>
              {copied ? 'COPIED' : 'COPY'}
            </button>
          </Block>
        ) : (
          <>
            <Block title={`Firmware version ${MOUSE_FIRMWARE}`}>
              <p role="status">{checking ? 'Checking for updates…' : 'You have the latest version!'}</p>
              <button className="link" disabled={checking} onClick={() => setChecking(true)}>CHECK FOR UPDATE</button>
            </Block>
            <Block title="Support" text={`Visit the ${name} support page for more information.`} />
            <Block title="Feature tour" text="Get a quick overview of your device feature">
              <button className="link" disabled title="Not part of this recreation">LAUNCH FEATURE TOUR</button>
            </Block>
          </>
        )}
      </section>

      <section aria-labelledby="general">
        <h2 id="general">GENERAL</h2>
        {id === 'mouse' ? (
          <Toggle label="Swap left/right buttons" checked={s.swapButtons} onChange={(swapButtons) => update({ swapButtons })} />
        ) : (
          <>
            <Toggle label="Always keep the keyboard in Linux layout" checked={s.windowsLayout}
              onChange={(windowsLayout) => update({ windowsLayout })} />
            <Toggle label="Use F1, F2, etc. keys as standard function keys" checked={s.standardFKeys}
              onChange={(standardFKeys) => update({ standardFKeys })} />
            <p>Press Fn + Esc to toggle this setting anytime.</p>
            <Block title="Disabled keys" text="Check the keys you want to disable.">
              {Object.entries(DISABLEABLE_KEYS).map(([key, label]) => {
                const supported = can.includes(key);
                const shown = isOff(key, label);
                const checked = wanted && supported ? wanted.includes(label) : shown;
                return (
                  <label key={key} className="check">
                    <input type="checkbox" disabled={off === null || !supported} checked={checked}
                      onChange={(e) => {
                        const now = wanted ?? Object.entries(DISABLEABLE_KEYS).filter(([k, l]) => isOff(k, l)).map(([, l]) => l);
                        void changeDisabledKeys(e.target.checked ? [...now, label] : now.filter((l) => l !== label));
                      }} />
                    {label}
                    {off !== null && !supported && ' (this keyboard cannot disable it)'}
                    {supported && checked !== shown && <span role="status" className="applying"> Applying…</span>}
                  </label>
                );
              })}
              {off === null && <p>Connect the keyboard to change these.</p>}
              {keysError && <p className="notice" role="alert">{keysError}. The boxes show what the keyboard last reported.</p>}
            </Block>
          </>
        )}
      </section>

      <section aria-labelledby="other">
        <h2 id="other">OTHER</h2>
        {id === 'mouse' && (
          <>
            <Toggle label="Automatically backup all devices" checked={s.autoBackup.mouse}
              onChange={(v) => update({ autoBackup: { ...s.autoBackup, mouse: v } })} />
            <p>Automatically backup all your device settings to the cloud<br />Last backup: none yet</p>
            <Block title="Restore backup" text="Restore settings from a backup for your device">
              <button className="link" onClick={() => restore.current?.showModal()}>RESTORE SETTINGS FROM BACKUP</button>
            </Block>
            <Block title="Restore to Default" text="Restore user device settings to their Default.">
              <button className="link" onClick={() => reset.current?.showModal()}>RESET TO DEFAULT SETTINGS</button>
            </Block>
          </>
        )}
        {id === 'keyboard' ? <RemoveKeyboard /> : (
          <Block title="Remove device" text="The device will not be reconnected automatically. You will have to pair the device again to use it.">
            <button className="link" disabled title="Pairing is not part of this recreation">REMOVE DEVICE</button>
          </Block>
        )}
      </section>

      {id === 'mouse' && (
        <>
          <dialog ref={restore} aria-labelledby="restore-title">
            <h2 id="restore-title">Choose the backup to restore</h2>
            <p>There are no backups. Cloud backup is not part of this recreation.</p>
            <form method="dialog"><button>CLOSE</button></form>
          </dialog>
          <dialog ref={reset} aria-labelledby="reset-title">
            <h2 id="reset-title">Restore to Default?</h2>
            <p>This resets every saved setting for {name}, including its application profiles.</p>
            <form method="dialog">
              <button className="primary" onClick={() => resetDevice('mouse')}>RESET</button>{' '}
              <button>CANCEL</button>
            </form>
          </dialog>
        </>
      )}
    </div>
  );
}
