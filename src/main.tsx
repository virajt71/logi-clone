import { Fragment, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import { App } from './App';
import './device/sync';
import { currentLanguage } from './i18n';
import { useLanguage } from './store/language';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WindowControls } from './components/WindowControls';
import { RingPopup } from './screens/popup/RingPopup';
import { keepRingsLinked } from './store/ringLinks';
import { keepNotificationsTold } from './store/notifications';
import './styles/tokens.css';
import './styles/popup.css';

window.addEventListener('unhandledrejection', (e) => {
  console.error('[ui] unhandled rejection:', e.reason);
});

const popup = window.location.hash === '#ring';
if (popup) document.documentElement.classList.add('popup');

else {
  keepRingsLinked();
  keepNotificationsTold();
}

// The pop-up is another window: it takes up a language chosen in the main one.
window.addEventListener('storage', (e) => { if (e.key === 'language') void useLanguage.persist.rehydrate(); });

/** Draws everything anew when the language changes. */
function InLanguage({ children }: { children: ReactNode }) {
  useLanguage((s) => s.choice);
  const code = currentLanguage();
  document.documentElement.lang = code;
  return <Fragment key={code}>{children}</Fragment>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <InLanguage>
        {popup ? <RingPopup /> : <><WindowControls /><App /></>}
      </InLanguage>
    </ErrorBoundary>
  </StrictMode>
);
