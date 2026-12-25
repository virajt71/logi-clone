/** Passes saved settings to the device backend, at start and whenever they change. Draws nothing. */
import type { SavedSettings } from '../../shared/devices';
import { useBacklight } from '../store/backlight';
import { GLOBAL, mouseButtons } from '../store/buttons';
import { usePointScroll } from '../store/pointScroll';

function appProfiles(): SavedSettings['apps'] {
  const buttons = mouseButtons.use.getState();
  const pointScroll = usePointScroll.getState();
  return Object.fromEntries(
    [...new Set([...buttons.apps, ...pointScroll.apps])].map((app) => [app, { buttons: buttons.profiles[app], pointScroll: pointScroll.profiles[app] }])
  );
}

function saved(): SavedSettings {
  const { on, pattern } = useBacklight.getState();
  return {
    pointScroll: usePointScroll.getState().profiles[GLOBAL],
    buttons: mouseButtons.use.getState().profiles[GLOBAL],
    apps: appProfiles(),
    // Nothing is stored until a backlight setting is changed; until then the keyboard is left alone.
    backlight: window.localStorage.getItem('backlight') === null ? undefined : { on, pattern }
  };
}

const bridge = window.deviceBridge;
// The ring pop-up loads this page too; only the main window speaks for the settings.
if (bridge && window.location.hash !== '#ring') {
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
  usePointScroll.subscribe(later);
  useBacklight.subscribe(later);
  mouseButtons.use.subscribe(later);
  send();
}
