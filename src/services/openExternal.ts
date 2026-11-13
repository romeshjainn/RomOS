import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

export const openExternal = async (url: string) => {
  try {
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(url.trim()).protocol)) return;
  } catch {
    return;
  }
  if (url.startsWith('mailto:') || url.startsWith('tel:')) {
    window.location.href = url;
    return;
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      /* fall through */
    }
  }
  window.open(url, '_blank');
};
