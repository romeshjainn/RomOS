import { useEffect, useMemo, useState } from 'react';
import { copySensitive } from '@/services/clipboard';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, KeyRound, Network, Plus, Repeat, Search, ShieldAlert, ShieldCheck, Star, Tag } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { openExternal } from '@/services/openExternal';
import { BrandIcon } from '../components/BrandIcon';
import { LoginModal } from '../components/LoginModal';
import type { Login } from '../types';
import { useLogins, vaultStore } from '../vaultStore';
import { categoryById, useCategories } from '../categories';
import type { CategoryId } from '../categories';
import { toastUndo } from '@/components/common/Feedback';
import { VaultMap } from '../components/VaultMap';
import { passwordStrength } from '../utils/strength';

type Filter = CategoryId | 'all' | 'map' | 'fav' | '2fa' | 'no2fa' | 'weak' | 'reused';

const host = (url: string) => url.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();

type LoginGroup = [string, Login[]];

function groupLogins(list: Login[], sort: 'recent' | 'az'): LoginGroup[] {
  const grouped = new Map<string, Login[]>();
  for (const login of list) {
    const key = `${login.name.trim().toLowerCase()}|${categoryById(login.category) ? login.category : ''}`;
    const group = grouped.get(key);
    if (group) group.push(login);
    else grouped.set(key, [login]);
  }
  const groups = Array.from(grouped.entries());
  if (sort === 'az') {
    groups.sort((a, b) => a[1][0].name.localeCompare(b[1][0].name, undefined, { sensitivity: 'base' }));
  }
  return groups;
}

const specials: { id: Filter; label: string; icon: LucideIcon; bg: string; fg: string; test: (l: Login) => boolean }[] = [
  { id: 'fav', label: 'Favorites', icon: Star, bg: 'color-mix(in srgb, var(--color-warn) 20%, transparent)', fg: 'var(--color-warn-text)', test: (l) => !!l.favorite },
  { id: '2fa', label: '2FA enabled', icon: ShieldCheck, bg: 'color-mix(in srgb, var(--color-ok) 15%, transparent)', fg: 'var(--color-ok-text)', test: (l) => l.twoFA },
  { id: 'no2fa', label: '2FA not enabled', icon: ShieldAlert, bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)', test: (l) => !l.twoFA },
];

export default function VaultPage() {
  const navigate = useNavigate();
  const items = useLogins();
  const categories = useCategories();
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cat, setCat] = useState<Filter>('all');
  const [sort, setSort] = useState<'recent' | 'az'>('recent');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((l) => l.id === selectedId);

  useEffect(() => {
    if (cat !== 'all' && cat !== 'map' && cat !== 'weak' && cat !== 'reused' && !specials.some((s) => s.id === cat) && !items.some((l) => l.category === cat)) setCat('all');
  }, [cat, items]);

  const health = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((l) => l.password && counts.set(l.password, (counts.get(l.password) ?? 0) + 1));
    const weak = new Set(items.filter((l) => l.password && passwordStrength(l.password).level === 1).map((l) => l.id));
    const reused = new Set(items.filter((l) => l.password && (counts.get(l.password) ?? 0) > 1).map((l) => l.id));
    const no2fa = new Set(items.filter((l) => !l.twoFA).map((l) => l.id));
    return { weak, reused, no2fa };
  }, [items]);

  const q = query.trim().toLowerCase();
  const special = specials.find((s) => s.id === cat);
  const visible = useMemo(() => items.filter((l) => {
    const passes = cat === 'all'
      ? true
      : cat === 'weak'
        ? health.weak.has(l.id)
        : cat === 'reused'
          ? health.reused.has(l.id)
          : special
            ? special.test(l)
            : l.category === cat;
    const matches = !q ||
      [l.name, l.username, host(l.url), l.notes ?? '', ...(l.linkedEmails ?? []), ...(l.phones ?? [])]
        .some((v) => v.toLowerCase().includes(q));
    return passes && matches;
  }), [items, cat, health, special, q]);
  const pinFavorites = cat === 'all' && !q;
  const favorites = useMemo(() => pinFavorites ? visible.filter((l) => l.favorite) : [], [pinFavorites, visible]);
  const rest = useMemo(() => pinFavorites ? visible.filter((l) => !l.favorite) : visible, [pinFavorites, visible]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const groups = useMemo(() => groupLogins(rest, sort), [rest, sort]);

  const sections = useMemo(() => [
    ...(favorites.length
      ? [{ id: 'favorites', label: 'Favorites', icon: Star, fg: 'var(--color-warn-text)', rows: groupLogins(favorites, sort) }]
      : []),
    ...categories.map((c) => ({
      id: c.id,
      label: c.label,
      icon: c.icon,
      fg: c.fg,
      rows: groups.filter(([, a]) => a[0].category === c.id),
    })),
    {
      id: 'uncategorized',
      label: 'Uncategorized',
      icon: Tag,
      fg: 'var(--color-muted)',
      rows: groups.filter(([, a]) => !categoryById(a[0].category)),
    },
  ].filter((s) => s.rows.length > 0), [categories, favorites, groups, sort]);

  const copy = async (login: Login) => {
    try {
      await copySensitive(login.password);
    } catch {
      return;
    }
    setCopiedId(login.id);
    setTimeout(() => setCopiedId((id) => (id === login.id ? null : id)), 1500);
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-notes/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button
            onClick={() => navigate('/')}
            aria-label="Back to Home"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm"
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Vault</h1>
            <p className="text-sm text-ink/70">{items.length} saved logins</p>
          </div>
          <span aria-hidden="true" />
        </header>

        <section className="flex gap-2 px-6 pt-6">
          <label className="flex h-12 min-w-0 grow items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
            <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
            <input
              type="search" enterKeyHint="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logins"
              aria-label="Search logins"
              className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/60 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
            />
          </label>
          <button
            onClick={() => setSort((v) => (v === 'recent' ? 'az' : 'recent'))}
            aria-label={sort === 'az' ? 'Sorted A to Z, switch to recently added' : 'Sorted by recently added, switch to A to Z'}
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-full border border-ink/10 bg-white px-4 text-xs font-semibold shadow-sm"
          >
            <ArrowUpDown size={16} strokeWidth={2} />
            {sort === 'az' ? 'A–Z' : 'Recent'}
          </button>
        </section>

        {items.length > 0 && (
          <section className="px-6 pt-4">
            <div className="rounded-xl border border-ink/5 bg-white p-2 shadow-card">
              <div className="flex items-center gap-1.5 px-2 pt-1 text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">
                <ShieldCheck size={14} strokeWidth={2} />
                Password health
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1">
                {([
                  { id: 'weak', label: 'Weak', icon: KeyRound, n: health.weak.size, bad: 'var(--color-danger)' },
                  { id: 'reused', label: 'Reused', icon: Repeat, n: health.reused.size, bad: 'var(--color-warn-text)' },
                  { id: 'no2fa', label: 'No 2FA', icon: ShieldAlert, n: health.no2fa.size, bad: 'var(--color-mod-notes)' },
                ] as const).map((h) => {
                  const on = cat === h.id;
                  const color = h.n ? h.bad : 'var(--color-ok-text)';
                  return (
                    <button
                      key={h.id}
                      onClick={() => setCat(on ? 'all' : h.id)}
                      aria-pressed={on}
                      aria-label={`${h.n} ${h.label.toLowerCase()} logins, ${on ? 'clear filter' : 'show them'}`}
                      className={`flex min-h-14 flex-col items-center justify-center rounded-lg px-2 py-2 transition-colors ${on ? 'bg-canvas ring-2 ring-ink/15' : 'active:bg-canvas'}`}
                    >
                      <span className="font-display text-xl font-semibold leading-6" style={{ color }}>{h.n}</span>
                      <span className="flex items-center gap-1 text-xs text-ink/70">
                        <h.icon size={12} strokeWidth={2} />
                        {h.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <section className="pt-4">
          <div className="flex gap-2 overflow-x-auto px-6 py-2 [scrollbar-width:none]">
            <button
              onClick={() => setCat('all')}
              aria-pressed={cat === 'all'}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                cat === 'all' ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'
              }`}
            >
              All
              <span className={`text-xs ${cat === 'all' ? 'text-white/70' : 'text-ink/70'}`}>{items.length}</span>
            </button>
            <button
              onClick={() => setCat('map')}
              aria-pressed={cat === 'map'}
              className={`flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                cat === 'map' ? 'bg-ink text-white' : 'bg-accent-soft text-accent-strong'
              }`}
            >
              <Network size={16} strokeWidth={2} />
              Map
            </button>
            {specials.map((s) => {
              const count = items.filter(s.test).length;
              const on = cat === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setCat(s.id)}
                  aria-pressed={on}
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors"
                  style={on ? { background: s.fg, color: 'var(--color-surface)' } : { background: s.bg, color: s.fg }}
                >
                  <s.icon size={16} strokeWidth={2} fill={s.id === 'fav' ? 'currentColor' : 'none'} />
                  {s.label}
                  <span className="text-xs opacity-70">{count}</span>
                </button>
              );
            })}
            {categories.map((c) => {
              const count = items.filter((l) => l.category === c.id).length;
              if (count === 0) return null;
              const on = cat === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCat(c.id)}
                  aria-pressed={on}
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors"
                  style={on ? { background: c.fg, color: 'var(--color-surface)' } : { background: c.bg, color: c.fg }}
                >
                  <c.icon size={16} strokeWidth={2} />
                  {c.label}
                  <span className="text-xs opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </section>

        {cat === 'map' ? (
          <section className="px-6">
            <VaultMap items={items} onOpen={setSelectedId} />
          </section>
        ) : (
        <section className="px-6 pt-2">
          {items.length === 0 ? (
            <div className="flex flex-col items-center px-4 pt-16 text-center">
              <span className="flex size-16 items-center justify-center rounded-xl bg-white shadow-card">
                <ShieldCheck size={30} strokeWidth={2} />
              </span>
              <h2 className="pt-4 font-display text-xl font-semibold">Your vault is empty</h2>
              <p className="pt-2 text-sm text-ink/70">Save a login to keep it safe and copy passwords in one tap.</p>
              <button onClick={() => navigate('/vault/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Add a login</button>
            </div>
          ) : (
            visible.length === 0 && <p className="py-6 text-center text-sm text-ink/70">No logins found</p>
          )}
          {sections.map((s) => (
          <div key={s.id} className="pt-4">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.8px]" style={{ color: s.fg }}>
            <s.icon size={14} strokeWidth={2} />
            {s.label}
          </span>
          <div className="mt-2 rounded-xl border border-ink/5 bg-white px-4 shadow-card">
            {s.rows.map(([key, accounts], i) => {
              const l = accounts[0];
              const multi = accounts.length > 1;
              const open = expanded === key;
              return (
              <div key={key} className={i > 0 ? 'border-t border-ink/10' : ''}>
              <div className="flex min-h-[72px] items-center gap-3 py-3">
                <button
                  onClick={() => (multi ? setExpanded(open ? null : key) : setSelectedId(l.id))}
                  aria-label={multi ? `${open ? 'Hide' : 'Show'} ${l.name} accounts` : `Open ${l.name} details`}
                  aria-expanded={multi ? open : undefined}
                  className="flex min-w-0 grow items-center gap-3 text-left"
                >
                  <BrandIcon icon={l.icon} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-base font-semibold leading-5">{l.name}</span>
                      {l.favorite && <Star size={14} strokeWidth={2} fill="currentColor" className="shrink-0 text-warn-text" />}
                    </span>
                    <span className="truncate text-sm leading-5 text-ink/70">
                      {multi ? `${accounts.length} accounts` : l.username}
                    </span>
                  </span>
                </button>
                {multi ? (
                  <span
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink"
                  >
                    <ChevronDown size={20} strokeWidth={2} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                  </span>
                ) : (
                <>
                <button
                  onClick={() => copy(l)}
                  aria-label={copiedId === l.id ? `${l.name} password copied` : `Copy ${l.name} password`}
                  className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                    copiedId === l.id ? 'bg-ok/15 text-ok-text' : 'bg-canvas text-ink'
                  }`}
                >
                  {copiedId === l.id ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
                </button>
                {l.url ? (
                <a
                  href={l.url}
                  onClick={(e) => {
                    e.preventDefault();
                    void openExternal(l.url);
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Go to ${l.name}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white"
                >
                  <ArrowUpRight size={20} strokeWidth={2} />
                </a>
                ) : (
                  <span aria-hidden="true" className="size-11 shrink-0" />
                )}
                </>
                )}
              </div>
              {multi && open && (
                <div className="mb-3 ml-14 flex flex-col gap-1 border-l border-ink/10 pl-3">
                  {accounts.map((a) => (
                    <div key={a.id} className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedId(a.id)}
                        aria-label={`Open ${a.name} account ${a.username}`}
                        className="flex min-h-11 min-w-0 grow items-center justify-between gap-3 rounded-lg px-3 text-left active:bg-canvas"
                      >
                        <span className="truncate text-sm font-semibold">{a.username}</span>
                        <ChevronRight size={18} strokeWidth={2} className="shrink-0 text-ink/70" />
                      </button>
                      <button
                        onClick={() => copy(a)}
                        aria-label={copiedId === a.id ? `${a.username} password copied` : `Copy ${a.username} password`}
                        className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                          copiedId === a.id ? 'bg-ok/15 text-ok-text' : 'bg-canvas text-ink'
                        }`}
                      >
                        {copiedId === a.id ? <Check size={20} strokeWidth={2} /> : <Copy size={20} strokeWidth={2} />}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              </div>
              );
            })}
          </div>
          </div>
          ))}
        </section>
        )}
      </div>

      <button
        onClick={() => navigate('/vault/new')}
        aria-label="Add login"
        className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-card"
      >
        <Plus size={26} strokeWidth={2} />
      </button>

      {selected && (
        <LoginModal
          key={selected.id}
          login={selected}
          onClose={() => setSelectedId(null)}
          onEdit={() => navigate(`/vault/${selected.id}/edit`)}
          onToggleFavorite={() => vaultStore.toggleFavorite(selected.id)}
          onDelete={() => {
            const restore = vaultStore.removeWithUndo(selected.id);
            toastUndo(`Deleted ${selected.name || 'login'}`, restore);
            setSelectedId(null);
          }}
        />
      )}
    </div>
  );
}
