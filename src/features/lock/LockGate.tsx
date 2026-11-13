import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { LockScreen } from './LockScreen';
import { autoLockMs, hasPin } from './lockService';
import { vaultStore } from '../vault/vaultStore';

function wipeVault() {
  try {
    if ((JSON.parse(localStorage.getItem('romos.settings') ?? '{}') as { wipeVaultOnLock?: boolean }).wipeVaultOnLock === false) return;
  } catch {
    /* default on */
  }
  vaultStore.lock();
}

export function LockGate({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(() => !import.meta.env.DEV && hasPin());
  const [opened, setOpened] = useState(() => import.meta.env.DEV || !hasPin());
  const hiddenAt = useRef(0);
  const pickerOpen = useRef(false);

  useEffect(() => {
    const onClick = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && t.type === 'file') pickerOpen.current = true;
    };
    const onLock = () => {
      if (!import.meta.env.DEV) {
        wipeVault();
        setLocked(true);
      }
    };
    window.addEventListener('romos:lock', onLock);
    document.addEventListener('click', onClick, true);
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        hiddenAt.current = Date.now();
        return;
      }
      const skip = pickerOpen.current;
      pickerOpen.current = false;
      if (!import.meta.env.DEV && !skip && hiddenAt.current && Date.now() - hiddenAt.current > autoLockMs()) {
        wipeVault();
        setLocked(true);
      }
      hiddenAt.current = 0;
    });
    return () => {
      window.removeEventListener('romos:lock', onLock);
      document.removeEventListener('click', onClick, true);
      void sub.then((h) => h.remove());
    };
  }, []);

  return (
    <>
      {opened && children}
      {locked && (
        <LockScreen
          onUnlock={() => {
            setOpened(true);
            setLocked(false);
          }}
        />
      )}
    </>
  );
}
