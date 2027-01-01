import { Fragment, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import { App } from './App';
import './store/deviceSync';
import { currentLanguage } from './i18n';
import { useLanguage } from './store/language';
import { applyAppearance, useAppearance } from './store/appearance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WindowControls } from './components/WindowControls';
import { RingPopup } from './screens/popup/RingPopup';
import { SpotlightOverlay } from './screens/spotlight/SpotlightOverlay';
import { keepRingsLinked } from './store/ringLinks';
import { keepNotificationsTold } from './store/notifications';
import { keepNativeWordsTold } from './store/nativeWords';
import { readSystemLayout } from './store/keyboardLayout';
import { useRing } from './store/ring';
import { keepSharingTold } from './store/share';
import { ShareNotices } from './components/ShareNotices';
import './styles/tokens.css';
import './styles/popup.css';

window.addEventListener('unhandledrejection', (e) => {
  console.error('[ui] unhandled rejection:', e.reason);
});

const RIGHT_TO_LEFT = new Set(['ar', 'fa', 'he', 'ur']);
const popup = window.location.hash === '#ring';
const overlay = window.location.hash === '#spotlight';
if (popup) document.documentElement.classList.add('popup');
else if (overlay) document.documentElement.classList.add('overlay');

else {
  keepRingsLinked();
  keepNotificationsTold();
  keepNativeWordsTold();
  // The computer's layout may have been switched while the window was in the background.
  readSystemLayout();
  window.addEventListener('focus', readSystemLayout);
  keepSharingTold();
}

const dress = () => applyAppearance(document.documentElement, useAppearance.getState(), popup);
dress();
useAppearance.subscribe(dress);

// The pop-up is another window: it takes up a language or a colour chosen in the main one.
window.addEventListener('storage', (e) => {
  if (e.key === 'language') void useLanguage.persist.rehydrate();
  if (e.key === 'appearance') void useAppearance.persist.rehydrate();
  // The ring's own On/Off item changes a setting from the pop-up.
  if (e.key === 'actions-ring' && !popup) void useRing.persist.rehydrate();
});

/** Draws everything anew when the language changes. */
function InLanguage({ children }: { children: ReactNode }) {
  useLanguage((s) => s.choice);
  const code = currentLanguage();
  document.documentElement.lang = code;
  // The overlay has no words, only places on the screen.
  document.documentElement.dir = !overlay && RIGHT_TO_LEFT.has(code) ? 'rtl' : 'ltr';
  return <Fragment key={code}>{children}</Fragment>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <InLanguage>
        {overlay ? <SpotlightOverlay /> : popup ? <RingPopup /> : <><WindowControls /><App /><ShareNotices /></>}
      </InLanguage>
    </ErrorBoundary>
  </StrictMode>
);
