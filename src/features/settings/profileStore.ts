import { useSyncExternalStore } from 'react';
import { getPin } from './settingsStore';

const KEY = 'romos.profile';
export const NAME_MAX = 24;

export interface Profile {
  name: string;
  photo?: string;
}

const read = (): Profile => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { name: typeof v.name === 'string' ? v.name : '', photo: typeof v.photo === 'string' ? v.photo : undefined };
  } catch {
    return { name: '' };
  }
};

let profile = read();
const listeners = new Set<() => void>();

export const profileStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  getSnapshot: () => profile,
  save(next: Profile) {
    profile = { name: next.name.trim().slice(0, NAME_MAX), photo: next.photo };
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
    } catch {
      /* storage unavailable */
    }
    listeners.forEach((l) => l());
  },
};

export const useProfile = () => useSyncExternalStore(profileStore.subscribe, profileStore.getSnapshot);

export const isSetupDone = (p: Profile) => p.name.trim().length > 0 && !!getPin();

/** Resizes the picked image to a small square JPEG data URL so it fits comfortably in localStorage. */
export function imageToAvatar(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        return reject(new Error('Could not read image'));
      }
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Not a valid image'));
    };
    img.src = url;
  });
}
