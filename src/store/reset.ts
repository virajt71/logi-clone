/** Restore to Default, for one device. The other device and the Actions Ring profiles are not touched. */
import { create } from 'zustand';
import type { BacklightPatch, ConnectedDevice, KeyboardBacklight, KeyboardOption } from '../../shared/devices';
import type { DeviceId } from '../devices';
import { DEFAULTS as BACKLIGHT, DURATIONS, useBacklight } from './backlight';
import { INITIAL as NO_ASSIGNMENTS, keyboardKeys, mouseButtons } from './buttons';
import { DEFAULTS, update } from './deviceSettings';
import { toDevice } from './keyboardDevice';
import { DEFAULTS as POINT_SCROLL, usePointScroll } from './pointScroll';
import { GLOBAL } from './profiles';
import { t } from '../i18n';

/** One reset at a time for each device, however often the button is found again. */
export const useResetting = create<Partial<Record<DeviceId, boolean>>>()(() => ({}));

const attempt = async (request: Promise<string | null>): Promise<string | null> =>
  request.catch(() => 'The change could not be sent');

/** The default backlight as this keyboard can take it. */
export function defaultBacklight(b: KeyboardBacklight): BacklightPatch {
  const patch = toDevice({ on: BACKLIGHT.on, pattern: BACKLIGHT.pattern, duration: BACKLIGHT.duration });
  if (!b.effects.includes(patch.effect!)) delete patch.effect;
  if (b.batterySavingSupported) patch.batterySaving = BACKLIGHT.batterySaving;
  // With automatic brightness the level is the light sensor's to choose.
  if (b.autoSupported) patch.auto = BACKLIGHT.auto;
  else patch.level = Math.min(BACKLIGHT.level, b.levels - 1);
  patch.duration = DURATIONS[BACKLIGHT.duration]!;
  return patch;
}

async function resetMouse(device: ConnectedDevice): Promise<string[]> {
  // The mouse first: saving the defaults then only confirms what it already has.
  const failed = await attempt(window.deviceBridge!.resetMouse(device.id));
  mouseButtons.use.setState(NO_ASSIGNMENTS);
  // Written out in full, so that they are sent again after a restart or reconnection.
  usePointScroll.setState({ apps: [], profiles: { [GLOBAL]: { ...POINT_SCROLL } } });
  update({ swapButtons: DEFAULTS.swapButtons });
  return failed ? [failed] : [];
}

async function resetKeyboard(device: ConnectedDevice): Promise<string[]> {
  const failures: string[] = [];
  keyboardKeys.use.setState(NO_ASSIGNMENTS);
  const state = device.keyboard;
  if (state?.backlight) {
    const failed = await attempt(window.deviceBridge!.setBacklight(defaultBacklight(state.backlight)));
    if (failed) failures.push(`${t('Backlighting')}: ${t(failed)}`);
    else useBacklight.setState(BACKLIGHT);
  } else {
    failures.push('Backlighting: it could not be read from the keyboard');
  }
  // Only what the keyboard says it has: printed actions on the F keys, laid out for this system.
  const option: KeyboardOption = {
    ...(typeof state?.standardFKeys === 'boolean' ? { standardFKeys: false } : {}),
    ...(typeof state?.osLayout === 'boolean' ? { osLayout: true } : {})
  };
  if (Object.keys(option).length) {
    const failed = await attempt(window.deviceBridge!.setKeyboardOption(option));
    if (failed) failures.push(t(failed));
  }
  if (state?.disableable.length) {
    const failed = await attempt(window.deviceBridge!.setDisabledKeys([]));
    if (failed) failures.push(`${t('Disabled keys')}: ${t(failed)}`);
    // Saved only once the keyboard has them on again, so the boxes keep showing the truth.
    else update({ disabledKeys: [] });
  }
  return failures;
}

/** Resolves to what could not be reset; an empty list means everything was. */
export async function restoreDefaults(id: DeviceId, device: ConnectedDevice): Promise<string[]> {
  if (useResetting.getState()[id]) return ['A reset is already running'];
  if (!window.deviceBridge || !device.online) return [id === 'mouse' ? 'The mouse is not connected' : 'The keyboard is not connected'];
  useResetting.setState({ [id]: true });
  try {
    return await (id === 'mouse' ? resetMouse(device) : resetKeyboard(device));
  } catch {
    return ['The settings could not be saved'];
  } finally {
    useResetting.setState({ [id]: false });
  }
}
