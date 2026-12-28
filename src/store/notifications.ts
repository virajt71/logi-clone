/** Keeps the main process told which notices are wanted, in the window's language. */
import { t } from '../i18n';
import { useAppSettings } from './appSettings';
import { useLanguage } from './language';

function send(): void {
  const s = useAppSettings.getState();
  void window.notifyBridge?.apply({
    lowBattery: !!s.lowBattery,
    lockKeys: !!s.lockKeys,
    micMute: !!s.micMute,
    // The names are left for the main process to fill in.
    text: {
      lowBattery: t('{name} battery is low {charge}', { name: '{name}', charge: '{charge}' }),
      capsOn: t('Caps Lock on'), capsOff: t('Caps Lock off'),
      numOn: t('Num Lock on'), numOff: t('Num Lock off'),
      scrollOn: t('Scroll Lock on'), scrollOff: t('Scroll Lock off'),
      micMuted: t('Microphone muted'), micOn: t('Microphone on')
    }
  });
}

export function keepNotificationsTold(): void {
  useAppSettings.subscribe(send);
  useLanguage.subscribe(send);
  send();
}
