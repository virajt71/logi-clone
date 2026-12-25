import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { RingPopup } from './screens/popup/RingPopup';
import './styles/tokens.css';
import './styles/ring.css';
import './styles/pages.css';
import './styles/popup.css';

const popup = window.location.hash === '#ring';
if (popup) document.documentElement.classList.add('popup');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {popup ? <RingPopup /> : <App />}
  </StrictMode>
);
