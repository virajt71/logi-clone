import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import { App } from './App';
import './device/sync';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WindowControls } from './components/WindowControls';
import { RingPopup } from './screens/popup/RingPopup';
import { keepRingsLinked } from './store/ringLinks';
import './styles/tokens.css';
import './styles/ring.css';
import './styles/pages.css';
import './styles/popup.css';

window.addEventListener('unhandledrejection', (e) => {
  console.error('[ui] unhandled rejection:', e.reason);
});

const popup = window.location.hash === '#ring';
if (popup) document.documentElement.classList.add('popup');

else keepRingsLinked();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {popup ? <RingPopup /> : <><WindowControls /><App /></>}
    </ErrorBoundary>
  </StrictMode>
);
