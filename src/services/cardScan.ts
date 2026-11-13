import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { TextRecognition } from '@capacitor-mlkit/text-recognition';

export type ScannedCard = { number?: string; expiry?: string; holder?: string };

const luhn = (d: string) => {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
};

const NOT_NAME = /(VALID|THRU|FROM|GOOD|BANK|CARD|CREDIT|DEBIT|VISA|MASTERCARD|RUPAY|AMEX|PLATINUM|SIGNATURE|WORLD|MEMBER|SINCE|LIMITED|LTD|CUSTOMER|CARE|HELP)/;

export function parseCardText(text: string): ScannedCard {
  const out: ScannedCard = {};

  const candidates = (text.match(/\d[\d -]{13,23}\d/g) ?? []).map((s) => s.replace(/\D/g, '')).filter((n) => n.length >= 15 && n.length <= 19);
  const num = candidates.find(luhn) ?? candidates[0];
  if (num) out.number = num;

  const fixed = text.replace(/\b[OoQ]([0-9])(?=\s*[/-])/g, '0$1');
  const expiries = [...fixed.matchAll(/\b(0[1-9]|1[0-2])\s*[/-]\s*(\d{2}|\d{4})\b/g)].map((m) => ({ mm: m[1], yy: m[2].slice(-2) }));
  expiries.sort((a, b) => Number(a.yy + a.mm) - Number(b.yy + b.mm));
  const latest = expiries.at(-1);
  if (latest) out.expiry = `${latest.mm}/${latest.yy}`;

  const holder = text
    .split('\n')
    .map((l) => l.trim().toUpperCase())
    .find((l) => /^[A-Z][A-Z .'-]{4,}$/.test(l) && l.includes(' ') && !NOT_NAME.test(l));
  if (holder) out.holder = holder;

  return out;
}

export async function scanCard(): Promise<ScannedCard | null> {
  let photo;
  try {
    photo = await Camera.getPhoto({ source: CameraSource.Camera, resultType: CameraResultType.Uri, saveToGallery: false, quality: 90 });
  } catch (e) {
    if (/cancel/i.test(String((e as Error)?.message ?? e))) return null;
    throw e;
  }
  const path = photo.path ?? photo.webPath;
  if (!path) throw new Error(`No photo path returned: ${JSON.stringify(Object.keys(photo))}`);
  const { text } = await TextRecognition.processImage({ path });
  return parseCardText(text);
}
