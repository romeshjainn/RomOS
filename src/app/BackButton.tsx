import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { App } from '@capacitor/app';
import { toast } from '@/components/common/Feedback';
import { runBackHandler } from './backStack';

const ROOT = ['/', '/setup'];

export default function BackButton() {
  const navigate = useNavigate();
  const lastRootBack = useRef(0);

  useEffect(() => {
    const sub = App.addListener('backButton', () => {
      if (document.querySelector('[aria-label="Locked"]')) return;
      if (runBackHandler()) return;
      const path = window.location.hash.replace(/^#/, '').split('?')[0] || '/';
      if (ROOT.includes(path)) {
        const t = Date.now();
        if (t - lastRootBack.current < 2000) return void App.exitApp();
        lastRootBack.current = t;
        toast('Press back again to exit');
        return;
      }
      if (['/search', '/insights', '/settings'].includes(path)) return navigate('/', { replace: true });
      if ((window.history.state?.idx ?? 0) === 0) return navigate('/', { replace: true });
      navigate(-1);
    });
    return () => void sub.then((h) => h.remove());
  }, [navigate]);

  return null;
}
