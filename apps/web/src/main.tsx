import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/overlays.css';
import { App } from './App.js';
import { EmbedView } from './components/EmbedView.js';
import { initPlatformPolyfills } from './utils/platformEnhancements.js';

const isEmbedMode = new URLSearchParams(window.location.search).get('embed') === '1';

void initPlatformPolyfills().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {isEmbedMode ? <EmbedView /> : <App />}
    </StrictMode>
  );
});
