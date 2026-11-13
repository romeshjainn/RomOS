import { registerPersisted } from '@/services/persist';
import { openExternal } from '@/services/openExternal';
import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Share } from '@capacitor/share';
import { BookOpen, Code2, FileText, Link2, Music2, ShoppingBag, Users, Video } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LinkCategory, SavedLink } from './types';

export const LINK_CATEGORIES: { id: LinkCategory; label: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { id: 'video', label: 'Videos', icon: Video, bg: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', fg: 'var(--color-danger)' },
  { id: 'article', label: 'Articles', icon: BookOpen, bg: 'var(--color-accent-soft)', fg: 'var(--color-accent-strong)' },
  { id: 'code', label: 'Code', icon: Code2, bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)' },
  { id: 'docs', label: 'Docs', icon: FileText, bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' },
  { id: 'social', label: 'Social', icon: Users, bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)' },
  { id: 'music', label: 'Music', icon: Music2, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' },
  { id: 'other', label: 'Other', icon: Link2, bg: 'var(--color-elevated)', fg: 'var(--color-muted)' },
];
export const categoryMeta = (id: LinkCategory) => LINK_CATEGORIES.find((c) => c.id === id)!;

/** Adds https:// when missing; undefined for anything that isn't a web/mail link. */
export function normalizeUrl(raw: string): string | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  const withScheme = /^([a-z][a-z0-9+.-]*:\/\/|mailto:)/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) && (u.protocol === 'mailto:' || u.hostname.includes('.')) ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** "github.com/user/repo" -> "repo — github.com" */
export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split('/').filter(Boolean).pop();
    const host = u.hostname.replace(/^www\./, '');
    return last ? `${decodeURIComponent(last).replace(/[-_]+/g, ' ')} — ${host}` : host;
  } catch {
    return url;
  }
}

const DOMAIN_CATEGORY: [RegExp, LinkCategory][] = [
  [/(^|\.)(youtube\.com|youtu\.be|vimeo\.com|twitch\.tv|netflix\.com|hotstar\.com|primevideo\.com|dailymotion\.com)$/, 'video'],
  [/(^|\.)(spotify\.com|music\.apple\.com|soundcloud\.com|jiosaavn\.com|gaana\.com|music\.youtube\.com)$/, 'music'],
  [/(^|\.)(github\.com|gitlab\.com|bitbucket\.org|stackoverflow\.com|stackexchange\.com|npmjs\.com|pypi\.org|codepen\.io|huggingface\.co|codesandbox\.io)$/, 'code'],
  [/(^|\.)(twitter\.com|x\.com|instagram\.com|facebook\.com|reddit\.com|linkedin\.com|threads\.net|t\.me|tiktok\.com|pinterest\.com|bsky\.app|news\.ycombinator\.com)$/, 'social'],
  [/(^|\.)(amazon\.[a-z.]+|amzn\.(in|to|eu)|flipkart\.com|myntra\.com|meesho\.com|ebay\.[a-z.]+|etsy\.com|ajio\.com|nykaa\.com|aliexpress\.com)$/, 'shopping'],
  [/(^|\.)(readthedocs\.io|notion\.so|developer\.mozilla\.org|docs\.google\.com|gitbook\.io|react\.dev)$|^(docs|developer|developers|devdocs)\./, 'docs'],
  [/(^|\.)(medium\.com|substack\.com|dev\.to|hashnode\.dev|wikipedia\.org|nytimes\.com|theverge\.com|bbc\.co\.uk|bbc\.com|thehindu\.com|indianexpress\.com|paulgraham\.com)$/, 'article'],
];

export function guessCategory(url: string): LinkCategory {
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\.|^m\./, '');
  } catch {
    return 'other';
  }
  if (host === 'music.youtube.com') return 'music';
  for (const [re, cat] of DOMAIN_CATEGORY) if (re.test(host)) return cat;
  return 'other';
}

export const categoryOf = (l: SavedLink): LinkCategory => l.category ?? guessCategory(l.url);
export const linkTags = (links: SavedLink[]) => [...new Set(links.flatMap((l) => l.tags))].sort();

export function searchLinks(list: SavedLink[], q: string): SavedLink[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return list;
  return list.filter((l) => {
    const hay = [l.title, l.url, l.description, l.siteName, l.author, categoryMeta(categoryOf(l)).label, ...l.tags].filter(Boolean).join(' ').toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

export function canonicalUrl(raw: string): string {
  try {
    const u = new URL(raw);
    if (u.protocol === 'mailto:') return raw.trim().toLowerCase();
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const params = [...u.searchParams.entries()].filter(([k]) => !/^utm_/i.test(k) && !['fbclid', 'gclid'].includes(k.toLowerCase()));
    const qs = new URLSearchParams(params).toString();
    const path = u.pathname.replace(/\/+$/, '');
    return `${host}${u.port ? `:${u.port}` : ''}${path}${qs ? `?${qs}` : ''}${u.hash}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

export const savedAt = (ts: number) =>
  new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

export function savedAgo(ts: number) {
  const m = Math.floor((Date.now() - ts) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d}d ago` : new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const openLink = (url: string) => openExternal(url);

export async function copyText(text: string) {
  try {
    if (Capacitor.isNativePlatform()) await Clipboard.write({ string: text });
    else await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function shareLink(url: string, title?: string): Promise<'shared' | 'copied' | 'failed' | 'cancelled'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, url });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ url, title });
      return 'shared';
    }
  } catch (e) {
    const err = e as { name?: string; message?: string };
    if (err.name === 'AbortError' || /cancel/i.test(err.message ?? '')) return 'cancelled';
    return 'failed';
  }
  return (await copyText(url)) ? 'copied' : 'failed';
}


let links: SavedLink[] = [];

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const linksStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => links,
  save(link: Omit<SavedLink, 'id' | 'createdAt'> & { id?: string; createdAt?: number }) {
    if (link.id && links.some((l) => l.id === link.id)) links = links.map((l) => (l.id === link.id ? ({ ...l, ...link } as SavedLink) : l));
    else links = [{ ...link, id: crypto.randomUUID(), createdAt: Date.now() }, ...links];
    emit();
  },
  togglePin(id: string) {
    links = links.map((l) => (l.id === id ? { ...l, pinned: !l.pinned } : l));
    emit();
  },
  remove(id: string) {
    links = links.filter((l) => l.id !== id);
    emit();
  },
  restore(link: SavedLink) {
    if (links.some((l) => l.id === link.id)) return;
    links = [link, ...links].sort((a, b) => b.createdAt - a.createdAt);
    emit();
  },
};

export const useLinks = () => useSyncExternalStore(linksStore.subscribe, linksStore.getSnapshot);

registerPersisted('links', { get: () => links, set: (v: SavedLink[]) => { links = v; emit(); }, subscribe: linksStore.subscribe });
