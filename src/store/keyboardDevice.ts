/** The connected keyboard, as the helper reports it. The keyboard is the source of truth for its backlight. */
import { create } from 'zustand';
import type { BacklightPatch, ConnectedDevice, KeyboardBacklight, KeyboardOption, KeyboardState } from '../../shared/devices';
import { DURATIONS, update, useBacklight, type Backlight, type Pattern } from './backlight';
import { setRemoved, update as updateSettings } from './deviceSettings';

/** The protocol's ids for the effects. 1 is one the keyboard has but that is not offered here. */
export const EFFECT_IDS: Record<Exclude<Pattern, 'None'>, number> = {
  Static: 0, Breathing: 2, Contrast: 3, Reaction: 4, Random: 5, Waves: 6
};

/** `error` and `keysError` are why the last change failed; `wanted…` is a change still on its way. */
export const useKeyboardDevice = create<{ device: ConnectedDevice | null; keyboard: KeyboardState | null; error: string | null; wantedKeys: string[] | null; keysError: string | null; wantedOption: KeyboardOption | null }>()(
  () => ({ device: null, keyboard: null, error: null, wantedKeys: null, keysError: null, wantedOption: null }));

/** The device's values in the screen's terms. */
export function fromDevice(b: KeyboardBacklight): Backlight {
  const nearest = DURATIONS.reduce((best, s, i) => (Math.abs(s - b.duration) < Math.abs(DURATIONS[best]! - b.duration) ? i : best), 0);
  const pattern = (Object.keys(EFFECT_IDS) as (keyof typeof EFFECT_IDS)[]).find((p) => EFFECT_IDS[p] === b.effect) ?? 'None';
  return { on: b.on, duration: nearest, auto: b.auto, level: b.level, batterySaving: b.batterySaving, pattern };
}

/** A change made on screen, in the device's terms. */
export function toDevice({ duration, pattern, ...rest }: Partial<Backlight>): BacklightPatch {
  return {
    ...rest,
    ...(duration === undefined ? {} : { duration: DURATIONS[duration] }),
    ...(pattern === undefined || pattern === 'None' ? {} : { effect: EFFECT_IDS[pattern] })
  };
}

let pending: Partial<Backlight> = {};
let timer: ReturnType<typeof setTimeout> | undefined;
let latest = 0;

// Whether this installation has never held a backlight setting; read before anything saves one.
let fresh = typeof window !== 'undefined' && window.location?.hash !== '#ring' && window.localStorage?.getItem('backlight') === null;

const follow = () => {
  const b = useKeyboardDevice.getState().keyboard?.backlight;
  if (b) useBacklight.setState(fromDevice(b));
};

/**
 * Shows the change at once and sends it; only a dragged slider waits to be sent where it comes to rest. Once
 * the keyboard has answered, the screen shows what it reports, with the reason if that is not what was asked.
 */
export function changeBacklight(patch: Partial<Backlight>): void {
  update(patch);
  useKeyboardDevice.setState({ error: null });
  pending = { ...pending, ...patch };
  const turn = ++latest;
  clearTimeout(timer);
  const send = async () => {
    const sent = toDevice(pending);
    const error = (await window.deviceBridge?.setBacklight(sent).catch(() => 'The change could not be sent')) ?? null;
    if (turn !== latest) return;
    pending = {};
    useKeyboardDevice.setState({ error });
    follow();
  };
  if ('duration' in patch || 'level' in patch) timer = setTimeout(() => void send(), 150);
  else void send();
}

let keysTurn = 0;

/**
 * Asks for these keys (by the names the Settings page lists) to be off. They are saved only once the keyboard
 * has them, so a change that fails leaves the boxes as they were.
 */
export async function changeDisabledKeys(names: string[]): Promise<void> {
  const turn = ++keysTurn;
  useKeyboardDevice.setState({ wantedKeys: names, keysError: null });
  const error = (await window.deviceBridge?.setDisabledKeys(names).catch(() => 'The change could not be sent')) ?? null;
  if (turn !== keysTurn) return;
  if (!error) updateSettings({ disabledKeys: names });
  useKeyboardDevice.setState({ wantedKeys: null, keysError: error });
}

/** The keyboard keeps these itself, so nothing is saved here. A failure shows where the disabled keys' does. */
export async function changeKeyboardOption(option: KeyboardOption): Promise<void> {
  useKeyboardDevice.setState((s) => ({ wantedOption: { ...s.wantedOption, ...option }, keysError: null }));
  const error = (await window.deviceBridge?.setKeyboardOption(option).catch(() => 'The change could not be sent')) ?? null;
  useKeyboardDevice.setState({ wantedOption: null, keysError: error });
}

export function receive(devices: ConnectedDevice[]): void {
  const device = devices.find((d) => d.kind === 'keyboard') ?? null;
  const keyboard = device?.keyboard ?? null;
  const prevOnline = useKeyboardDevice.getState().device?.online ?? false;
  // Clear a stale write error once the keyboard comes back online.
  const clearError = !prevOnline && Boolean(device?.online);
  useKeyboardDevice.setState({ device, keyboard, ...(clearError ? { error: null, keysError: null } : {}) });
  // A device removed earlier is listed again once it has been paired and is found.
  for (const found of devices) setRemoved(found.kind, false);
  // A new installation starts on Static; after that the effect is whatever was last chosen.
  if (fresh && keyboard?.backlight) {
    fresh = false;
    if (keyboard.backlight.effect !== EFFECT_IDS.Static && keyboard.backlight.effects.includes(EFFECT_IDS.Static)) {
      follow();
      changeBacklight({ pattern: 'Static' });
      return;
    }
  }
  // What the screen shows follows the keyboard, unless a change is still on its way there.
  if (!Object.keys(pending).length) follow();
}

const bridge = typeof window === 'undefined' ? undefined : window.deviceBridge;
if (bridge) {
  bridge.onChange(receive);
  void bridge.list().then(receive);
}

export const refreshKeyboard = (hosts = false) => void window.deviceBridge?.refresh(hosts);
