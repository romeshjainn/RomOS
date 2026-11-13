import { useEffect } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { router } from '@/app/router';

interface ShareTargetPlugin {
  getPending(): Promise<{ text?: string | null }>;
  addListener(event: 'shared', cb: (d: { text: string }) => void): Promise<{ remove: () => Promise<void> }>;
}

const ShareTarget = registerPlugin<ShareTargetPlugin>('ShareTarget');

function open(text?: string | null) {
  if (!text) return;
  const m = text.match(/https?:\/\/[^\s]+/i);
  const url = m ? m[0] : text.trim();
  void router.navigate(`/links/new?url=${encodeURIComponent(url)}`);
}

export function useShareTarget() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void ShareTarget.getPending().then((r) => open(r.text));
    const sub = ShareTarget.addListener('shared', (d) => open(d.text));
    return () => {
      void sub.then((s) => s.remove());
    };
  }, []);
}
