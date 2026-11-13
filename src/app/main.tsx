import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';
import App from './App';
import { LockGate } from '@/features/lock';

try {
  const size = (JSON.parse(localStorage.getItem('romos.settings') ?? '{}') as { textSize?: string }).textSize;
  document.documentElement.style.fontSize = size === 'Small' ? '15px' : size === 'Large' ? '18px' : '16px';
} catch {
  /* storage unavailable */
}

document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement;
  if (!el.matches('input:not([type=file]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]')) return;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LockGate>
      <App />
    </LockGate>
  </StrictMode>,
);
