import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';

const delayMs = () => {
  try {
    const v = (JSON.parse(localStorage.getItem('romos.settings') ?? '{}') as { clipboardClear?: string }).clipboardClear ?? '30 sec';
    if (v === 'Off') return 0;
    const [n, unit] = v.split(' ');
    return Number(n) * (unit === 'min' ? 60000 : 1000);
  } catch {
    return 30000;
  }
};

let timer: ReturnType<typeof setTimeout> | undefined;

export async function copySensitive(text: string) {
  const native = Capacitor.isNativePlatform();
  if (native) await Clipboard.write({ string: text });
  else await navigator.clipboard.writeText(text);
  clearTimeout(timer);
  const ms = delayMs();
  if (!ms) return;
  timer = setTimeout(() => {
    if (native) {
      void Clipboard.write({ string: '' }).catch(() => undefined);
      return;
    }
    void navigator.clipboard
      .readText()
      .then((cur) => (cur === text ? navigator.clipboard.writeText('') : undefined))
      .catch(() => navigator.clipboard.writeText('').catch(() => undefined));
  }, ms);
}
