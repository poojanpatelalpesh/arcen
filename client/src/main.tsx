import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/sansation/300.css';
import '@fontsource/sansation/400.css';
import '@fontsource/sansation/700.css';
import './styles/global.css';
import { initSmoothScroll } from './lib/motion';
import App from './App';

// Always start at the top: the intro and hero are a sequence.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// Smooth scroll must exist before any component locks/unlocks it.
initSmoothScroll();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
