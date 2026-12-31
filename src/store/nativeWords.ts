/** Keeps the main process told what its tray menu and file dialogs say, in the window's language. */
import { t } from '../i18n';
import { useLanguage } from './language';

function send(): void {
  void window.windowBridge?.setWords({
    // The name is left for the main process to fill in.
    open: t('Open {name}', { name: '{name}' }), exit: t('Exit'),
    addApp: t('Add other application'), programs: t('Programs'), allFiles: t('All files'),
    exportProfile: t('Export selected profile'), importProfile: t('Select profile file to be imported'), profiles: t('Profiles')
  });
}

export function keepNativeWordsTold(): void {
  useLanguage.subscribe(send);
  send();
}
