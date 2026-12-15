import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { useLab } from './application/store';
import { initPwa } from './infrastructure/pwa';

initPwa(import.meta.env.PROD);

// Faqat ishlab chiqish rejimida: konsoldan holatni ko'rish/sinash uchun
if (import.meta.env.DEV) (window as unknown as { __lab: typeof useLab }).__lab = useLab;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
