import { useMemo } from 'react';
import { AtSign, KeyRound, Link2, Phone, ShieldAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Login } from '../types';
import { BrandIcon } from './BrandIcon';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NODES = 6;

type Hub = { key: string; label: string; logins: Login[] };

const group = (items: Login[], keysOf: (l: Login) => string[]): Hub[] => {
  const map = new Map<string, Hub>();
  for (const l of items) {
    for (const raw of new Set(keysOf(l).map((k) => k.trim()).filter(Boolean))) {
      const k = raw.toLowerCase();
      const hub = map.get(k) ?? { key: k, label: raw, logins: [] };
      hub.logins.push(l);
      map.set(k, hub);
    }
  }
  return [...map.values()].sort((a, b) => b.logins.length - a.logins.length);
};

function Graph({ hub, icon: Icon, tone, onOpen }: { hub: Hub; icon: LucideIcon; tone: string; onOpen: (id: string) => void }) {
  const shown = hub.logins.slice(0, MAX_NODES);
  const extra = hub.logins.length - shown.length;
  const nodes = shown.map((l, i) => {
    const a = (i / shown.length) * Math.PI * 2 - Math.PI / 2;
    return { l, x: 50 + Math.cos(a) * 36, y: 50 + Math.sin(a) * 36 };
  });
  const single = shown.length === 1;

  return (
    <div className="rounded-xl border border-ink/5 bg-white p-4 shadow-card">
      <div className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${tone} 15%, transparent)`, color: tone }}>
          <Icon size={16} strokeWidth={2} />
        </span>
        <span className="min-w-0 grow truncate text-sm font-semibold">{hub.label}</span>
        <span className="shrink-0 text-xs text-ink/70">
          {hub.logins.length} {hub.logins.length === 1 ? 'app' : 'apps'}
        </span>
      </div>
      <div className="relative mx-auto mt-3 aspect-square w-full max-w-[300px]">
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {nodes.map((n) => (
            <line key={n.l.id} x1="50" y1="50" x2={single ? 50 : n.x} y2={single ? 14 : n.y} stroke={tone} strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <span
          className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white shadow-card"
          style={{ background: tone }}
        >
          <Icon size={24} strokeWidth={2} />
        </span>
        {nodes.map((n) => (
          <button
            key={n.l.id}
            onClick={() => onOpen(n.l.id)}
            aria-label={`Open ${n.l.name}`}
            className="absolute flex w-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
            style={{ left: `${single ? 50 : n.x}%`, top: `${single ? 14 : n.y}%` }}
          >
            <BrandIcon icon={n.l.icon} size={40} />
            <span className="w-full truncate text-center text-xs font-medium">{n.l.name}</span>
          </button>
        ))}
        {extra > 0 && <span className="absolute bottom-0 right-0 rounded-full bg-ink/5 px-2 py-1 text-xs font-semibold text-ink/70">+{extra} more</span>}
      </div>
    </div>
  );
}

function Block({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="pt-6">
      <span className="text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{title}</span>
      <p className="pb-3 text-xs text-ink/70">{sub}</p>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function VaultMap({ items, onOpen }: { items: Login[]; onOpen: (id: string) => void }) {
  const { emails, phones, shared, unlinked } = useMemo(() => {
    const emails = group(items, (l) => [...(l.linkedEmails ?? []), ...(EMAIL.test(l.username.trim()) ? [l.username] : [])]);
    const phones = group(items, (l) => l.phones ?? []);
    const shared = group(items.filter((l) => l.password), (l) => [l.password])
      .filter((h) => h.logins.length > 1)
      .map((h, i) => ({ ...h, label: `Shared password ${i + 1}` }));
    const unlinked = items.filter((l) => !(l.linkedEmails?.length || l.phones?.length || EMAIL.test(l.username.trim())));
    return { emails, phones, shared, unlinked };
  }, [items]);

  if (items.length === 0) return <p className="py-10 text-center text-sm text-ink/70">Add logins to see how they connect.</p>;

  return (
    <div className="pb-2">
      <div className="grid grid-cols-3 gap-2.5 pt-3">
        {[
          { n: emails.length, label: 'Emails', icon: AtSign, tone: 'var(--color-mod-vault)' },
          { n: phones.length, label: 'Phones', icon: Phone, tone: 'var(--color-mod-money)' },
          { n: shared.length, label: 'Shared', icon: ShieldAlert, tone: 'var(--color-danger)' },
        ].map((s) => (
          <div key={s.label} className="flex flex-col items-start gap-1 rounded-xl border border-ink/5 bg-white p-3 shadow-sm">
            <span className="flex size-8 items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${s.tone} 15%, transparent)`, color: s.tone }}>
              <s.icon size={16} strokeWidth={2} />
            </span>
            <span className="font-display text-xl font-semibold leading-6">{s.n}</span>
            <span className="text-xs text-ink/70">{s.label}</span>
          </div>
        ))}
      </div>

      {shared.length > 0 && (
        <Block title="Shared passwords" sub="These apps use the same password. Change them to keep each account safe.">
          {shared.map((h) => (
            <Graph key={h.key} hub={h} icon={KeyRound} tone="var(--color-danger)" onOpen={onOpen} />
          ))}
        </Block>
      )}

      {emails.length > 0 && (
        <Block title="Linked emails" sub="Which apps are tied to each email address.">
          {emails.map((h) => (
            <Graph key={h.key} hub={h} icon={AtSign} tone="var(--color-mod-vault)" onOpen={onOpen} />
          ))}
        </Block>
      )}

      {phones.length > 0 && (
        <Block title="Linked phone numbers" sub="Which apps are tied to each number.">
          {phones.map((h) => (
            <Graph key={h.key} hub={h} icon={Phone} tone="var(--color-mod-money)" onOpen={onOpen} />
          ))}
        </Block>
      )}

      {unlinked.length > 0 && (
        <Block title="Not linked" sub="No email or phone saved for these logins.">
          <div className="flex flex-wrap gap-2">
            {unlinked.map((l) => (
              <button key={l.id} onClick={() => onOpen(l.id)} className="flex h-11 items-center gap-2 rounded-full border border-ink/10 bg-white px-4 text-sm font-semibold">
                <Link2 size={14} strokeWidth={2} className="text-ink/70" />
                {l.name}
              </button>
            ))}
          </div>
        </Block>
      )}
    </div>
  );
}
