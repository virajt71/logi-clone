import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Toggle } from '../../components/controls';
import { DEVICES, type DeviceId } from '../../devices';
import { DISABLEABLE_KEYS, resetDevice, update, useDeviceSettings } from '../../store/deviceSettings';

/** Placeholder values: there is no device to read them from. */
const FIRMWARE: Record<DeviceId, string> = { mouse: '19.1.15', keyboard: '71.3.21' };
const SERIAL = 'SN-0000-DEMO';

function Block({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="block">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

/** One scrolling page per device: ABOUT, GENERAL, OTHER (spec 3.7, Update 27). */
export function DeviceSettingsScreen({ id }: { id: DeviceId }) {
  const s = useDeviceSettings();
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const restore = useRef<HTMLDialogElement>(null);
  const reset = useRef<HTMLDialogElement>(null);
  const name = DEVICES[id].name;

  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => setChecking(false), 1000);
    return () => clearTimeout(timer);
  }, [checking]);

  return (
    <div className="device-settings">
      <section aria-labelledby="about">
        <h2 id="about">ABOUT</h2>
        <Block title={`Firmware version ${FIRMWARE[id]}`}>
          <p role="status">{checking ? 'Checking for updates…' : 'You have the latest version!'}</p>
          <button className="link" disabled={checking} onClick={() => setChecking(true)}>CHECK FOR UPDATE</button>
        </Block>
        {id === 'keyboard' && (
          <Block title={`Serial number: ${SERIAL}`}>
            <button className="link" onClick={() => { void navigator.clipboard.writeText(SERIAL).then(() => setCopied(true)); }}>
              {copied ? 'COPIED' : 'COPY'}
            </button>
          </Block>
        )}
        <Block title="Support" text={`Visit the ${name} support page for more information.`} />
        <Block title="Feature tour" text="Get a quick overview of your device feature">
          <button className="link" disabled title="Not part of this recreation">LAUNCH FEATURE TOUR</button>
        </Block>
      </section>

      <section aria-labelledby="general">
        <h2 id="general">GENERAL</h2>
        {id === 'mouse' ? (
          <Toggle label="Swap left/right buttons" checked={s.swapButtons} onChange={(swapButtons) => update({ swapButtons })} />
        ) : (
          <>
            <Toggle label="Always keep the keyboard in Windows layout" checked={s.windowsLayout}
              onChange={(windowsLayout) => update({ windowsLayout })} />
            <Toggle label="Use F1, F2, etc. keys as standard function keys" checked={s.standardFKeys}
              onChange={(standardFKeys) => update({ standardFKeys })} />
            <p>Press Fn + Esc to toggle this setting anytime.</p>
            <Block title="Disabled keys" text="Check the keys you want to disable.">
              {DISABLEABLE_KEYS.map((key) => (
                <label key={key} className="check">
                  <input type="checkbox" checked={s.disabledKeys.includes(key)}
                    onChange={(e) => update({ disabledKeys: e.target.checked ? [...s.disabledKeys, key] : s.disabledKeys.filter((k) => k !== key) })} />
                  {key}
                </label>
              ))}
            </Block>
          </>
        )}
      </section>

      <section aria-labelledby="other">
        <h2 id="other">OTHER</h2>
        <Toggle label="Automatically backup all devices" checked={s.autoBackup[id]}
          onChange={(v) => update({ autoBackup: { ...s.autoBackup, [id]: v } })} />
        <p>Automatically backup all your device settings to the cloud<br />Last backup: none yet</p>
        <Block title="Restore backup" text="Restore settings from a backup for your device">
          <button className="link" onClick={() => restore.current?.showModal()}>RESTORE SETTINGS FROM BACKUP</button>
        </Block>
        <Block title="Restore to Default" text="Restore user device settings to their Default.">
          <button className="link" onClick={() => reset.current?.showModal()}>RESET TO DEFAULT SETTINGS</button>
        </Block>
        <Block title="Remove device" text="The device will not be reconnected automatically. You will have to pair the device again to use it.">
          <button className="link" disabled title="Pairing is not part of this recreation">REMOVE DEVICE</button>
        </Block>
      </section>

      <dialog ref={restore} aria-labelledby="restore-title">
        <h2 id="restore-title">Choose the backup to restore</h2>
        <p>There are no backups. Cloud backup is not part of this recreation.</p>
        <form method="dialog"><button>CLOSE</button></form>
      </dialog>
      <dialog ref={reset} aria-labelledby="reset-title">
        <h2 id="reset-title">Restore to Default?</h2>
        <p>This resets every saved setting for {name}, including its application profiles.</p>
        <form method="dialog">
          <button className="primary" onClick={() => resetDevice(id)}>RESET</button>{' '}
          <button>CANCEL</button>
        </form>
      </dialog>
    </div>
  );
}
