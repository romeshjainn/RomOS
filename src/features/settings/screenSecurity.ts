import { Capacitor, registerPlugin } from '@capacitor/core';

const ScreenSecurity = registerPlugin<{ setAllowScreenshots(o: { allow: boolean }): Promise<void> }>('ScreenSecurity');

export function applyScreenSecurity(allow: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  void ScreenSecurity.setAllowScreenshots({ allow }).catch(() => undefined);
}
