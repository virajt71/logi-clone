/** Passes saved settings to the device backend, at start and whenever they change. Draws nothing. */
import type { SavedSettings } from '../../shared/devices';
import { GLOBAL, keyboardKeys, mouseButtons } from '../store/buttons';
import { useDeviceSettings } from '../store/deviceSettings';
import { usePointScroll } from '../store/pointScroll';
import { useSpotlight } from '../store/spotlight';

function appProfiles(): SavedSettings['apps'] {
  const buttons = mouseButtons.use.getState();
  const pointScroll = usePointScroll.getState();
  const keys = keyboardKeys.use.getState();
  return Object.fromEntries(
    [...new Set([...buttons.apps, ...pointScroll.apps, ...keys.apps])].map((app) =>
      [app, { buttons: buttons.profiles[app], pointScroll: pointScroll.profiles[app], keys: keys.profiles[app] }])
  );
}

function saved(): SavedSettings {
  return {
    pointScroll: usePointScroll.getState().profiles[GLOBAL],
    buttons: mouseButtons.use.getState().profiles[GLOBAL],
    keys: keyboardKeys.use.getState().profiles[GLOBAL],
    disabledKeys: useDeviceSettings.getState().disabledKeys,
    apps: appProfiles(),
    spotlight: useSpotlight.getState()
  };
}

const bridge = window.deviceBridge;
// The ring pop-up and the pointer effect load this page too; only the main window speaks for the settings.
if (bridge && !['#ring', '#spotlight'].includes(window.location.hash)) {
  let timer: number | undefined;
  let sent = '';
  const send = () => {
    const settings = saved();
    const next = JSON.stringify(settings);
    if (next === sent) return;
    sent = next;
    void bridge.apply(settings);
  };
  // A dragged slider changes many times a second; send where it comes to rest.
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(send, 200);
  };
  // Flush any pending debounced change before the window unloads.
  window.addEventListener('beforeunload', () => {
    window.clearTimeout(timer);
    send();
  });
  usePointScroll.subscribe(later);
  useDeviceSettings.subscribe(later);
  keyboardKeys.use.subscribe(later);
  mouseButtons.use.subscribe(later);
  useSpotlight.subscribe(later);
  useSpotlight.subscribe((settings) => window.spotlightBridge?.change(settings));
  send();
}
