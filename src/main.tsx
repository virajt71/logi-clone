import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/700.css';
import { App } from './App';
import './device/sync';
import { WindowControls } from './components/WindowControls';
import { RingPopup } from './screens/popup/RingPopup';
import { keepRingsLinked } from './store/ringLinks';
import './styles/tokens.css';
import './styles/ring.css';
import './styles/pages.css';
import './styles/popup.css';

const popup = window.location.hash === '#ring';
if (popup) document.documentElement.classList.add('popup');

else keepRingsLinked();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {popup ? <RingPopup /> : <><WindowControls /><App /></>}
  </StrictMode>
);
