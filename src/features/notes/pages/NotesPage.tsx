import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Plus, Search, StickyNote } from 'lucide-react';
import { JournalView } from '../components/JournalView';
import { NoteRow } from '../components/NoteRow';
import NotesInsights from '../components/NotesInsights';
import { kindOf, searchNotes, sortNotes, useNotes } from '../data';
import type { NoteKind } from '../types';

type Tab = 'all' | NoteKind;

export default function NotesPage() {
  const navigate = useNavigate();
  const notes = useNotes();
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');

  const [cat, setCat] = useState('');
  const cats = useMemo(() => [...new Set(notes.filter((n) => kindOf(n) === 'note' && n.category).map((n) => n.category as string))], [notes]);
  const activeCat = cats.includes(cat) ? cat : '';
  const showCats = (tab === 'all' || tab === 'note') && cats.length > 1;
  const list = useMemo(
    () =>
      sortNotes(
        searchNotes(notes, q)
          .filter((n) => (tab === 'all' ? q.trim() !== '' || kindOf(n) !== 'journal' : kindOf(n) === tab))
          .filter((n) => !showCats || !activeCat || (kindOf(n) === 'note' && n.category === activeCat)),
      ),
    [notes, q, tab, showCats, activeCat],
  );
  const counts = (k: NoteKind) => notes.filter((n) => kindOf(n) === k).length;
  const fabKind: NoteKind = tab === 'all' ? 'note' : tab;
  const open = (id: string) => navigate(`/notes/${id}/edit`);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: `All · ${notes.length}` },
    { id: 'note', label: `Notes · ${counts('note')}` },
    { id: 'journal', label: `Journal · ${counts('journal')}` },
    { id: 'snippet', label: `Code · ${counts('snippet')}` },
  ];

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-mod-notes/15 opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-64 size-72 rounded-full bg-mod-notes/15 opacity-80 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-[calc(112px+env(safe-area-inset-bottom))] [scrollbar-width:none]">
        <header className="grid grid-cols-[44px_1fr_44px] items-center gap-4 px-6 pt-6">
          <button onClick={() => navigate('/')} aria-label="Back to Home" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white shadow-sm">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <div className="flex flex-col items-center text-center">
            <h1 className="font-display text-title font-semibold tracking-[-0.8px]">Notes</h1>
            <p className="text-sm text-ink/70">{notes.length} {notes.length === 1 ? 'item' : 'items'}</p>
          </div>
          <span aria-hidden="true" />
        </header>

        {notes.length === 0 ? (
          <div className="flex flex-col items-center px-10 pt-24 text-center">
            <span className="flex size-16 items-center justify-center rounded-[28px] bg-white shadow-card"><StickyNote size={30} strokeWidth={2} /></span>
            <h2 className="pt-4 font-display text-xl font-semibold">No notes yet</h2>
            <p className="pt-2 text-sm text-ink/70">Notes, a daily journal and code snippets, all in one place.</p>
            <button onClick={() => navigate('/notes/new')} className="mt-6 h-12 rounded-full bg-ink px-6 text-sm font-semibold text-white">Write a note</button>
          </div>
        ) : (
          <>
            {tab === 'all' && !q.trim() && <NotesInsights notes={notes} />}

            <section className="px-6 pt-4">
              <label className="flex h-12 items-center gap-3 rounded-full border border-ink/10 bg-white px-4 shadow-sm">
                <Search size={20} strokeWidth={2} className="shrink-0 text-ink/70" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all notes, journal, code" aria-label="Search notes" className="min-w-0 grow bg-transparent text-sm outline-none placeholder:text-ink/60" />
              </label>
            </section>

            <section className="px-6 pt-4">
              <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                {tabs.map((t) => (
                  <button key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={`flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${tab === t.id ? 'bg-ink text-white' : 'border border-ink/10 bg-white text-ink'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </section>

            {showCats && (
              <section className="px-6 pt-1">
                <div className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                  {['', ...cats].map((c) => (
                    <button key={c || 'all'} onClick={() => setCat(c)} aria-pressed={activeCat === c} className={`flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${activeCat === c ? 'bg-mod-notes/20 text-ink ring-1 ring-mod-notes/40' : 'border border-ink/10 bg-white text-ink/70'}`}>
                      {c || 'All categories'}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {tab === 'journal' && !q.trim() ? (
              <JournalView notes={notes} onOpen={open} onWrite={(date) => navigate(`/notes/new?kind=journal&date=${date}`)} />
            ) : list.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink/70">{q ? `Nothing matches “${q}”` : 'Nothing here yet'}</p>
            ) : (
              <section className="px-6 pt-4">
                <div className="rounded-[28px] border border-ink/5 bg-white px-4 shadow-card">
                  {list.map((n, i) => <NoteRow key={n.id} note={n} first={i === 0} showKind={tab === 'all'} onOpen={() => open(n.id)} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <button onClick={() => navigate(`/notes/new?kind=${fabKind}`)} aria-label={`New ${fabKind}`} className="absolute bottom-[calc(24px+env(safe-area-inset-bottom))] right-6 flex size-14 items-center justify-center rounded-full bg-ink text-white shadow-[0_12px_32px_rgba(17,17,19,0.3),inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Plus size={26} strokeWidth={2} />
      </button>
    </div>
  );
}
