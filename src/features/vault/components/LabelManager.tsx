import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useBackHandler } from '@/app/backStack';
import { confirmSheet, toastUndo } from '@/components/common/Feedback';
import { categoryStore, palette, useCategories } from '../categories';
import { vaultStore } from '../vaultStore';

interface LabelManagerProps {
  onClose: () => void;
  onCreated?: (id: string) => void;
}

export function LabelManager({ onClose, onCreated }: LabelManagerProps) {
  const categories = useCategories();
  const [newName, setNewName] = useState('');
  const [colorOpen, setColorOpen] = useState<string | null>(null);

  useBackHandler(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const add = () => {
    const name = newName.trim();
    if (!name) return;
    const created = categoryStore.add(name, palette[categories.length % palette.length]);
    setNewName('');
    onCreated?.(created.id);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Manage labels">
      <div onClick={onClose} className="absolute inset-0 bg-ink/30 backdrop-blur-[2px] transition-opacity duration-300 starting:opacity-0" />

      <div className="relative max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-t-xl bg-white px-6 pb-[calc(32px+env(safe-area-inset-bottom))] pt-3 shadow-card transition-transform duration-300 [scrollbar-width:none] starting:translate-y-full">
        <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />

        <div className="flex items-center justify-between pt-3">
          <h2 className="font-display text-[17px] font-semibold">Manage labels</h2>
          <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-canvas">
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="New label, e.g. Travel"
            aria-label="New label name"
            className="h-12 min-w-0 grow rounded-lg bg-canvas px-4 text-base outline-none placeholder:text-ink/60 focus:ring-2 focus:ring-accent-strong/30"
          />
          <button
            onClick={add}
            disabled={!newName.trim()}
            aria-label="Add label"
            className="flex h-12 shrink-0 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus size={18} strokeWidth={2} />
            Add
          </button>
        </div>

        <ul className="mt-4 flex flex-col">
          {categories.map((c, i) => (
            <li key={c.id} className={i > 0 ? 'border-t border-ink/10' : ''}>
              <div className="flex min-h-[64px] items-center gap-3">
                <button
                  onClick={() => setColorOpen(colorOpen === c.id ? null : c.id)}
                  aria-label={`Change color of ${c.label}`}
                  aria-expanded={colorOpen === c.id}
                  className="flex size-11 shrink-0 items-center justify-center rounded-md"
                  style={{ background: c.bg, color: c.fg }}
                >
                  <c.icon size={20} strokeWidth={2} />
                </button>
                <input
                  key={c.label}
                  defaultValue={c.label}
                  aria-label={`Rename ${c.label}`}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v) categoryStore.update(c.id, { label: v });
                    else e.target.value = c.label;
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  className="h-11 min-w-0 grow rounded-xl bg-transparent px-2 text-base font-semibold outline-none focus:bg-canvas"
                />
                <button
                  onClick={async () => {
                    const ok = await confirmSheet({
                      title: `Delete ${c.label}?`,
                      message: 'Logins with this label will become uncategorized.',
                      confirmLabel: 'Delete',
                      danger: true,
                    });
                    if (!ok) return;
                    const ids = vaultStore.getSnapshot().filter((l) => l.category === c.id).map((l) => l.id);
                    const index = categories.findIndex((x) => x.id === c.id);
                    categoryStore.remove(c.id);
                    toastUndo(`Deleted ${c.label}`, () => {
                      categoryStore.restore(c, index);
                      vaultStore.assignCategory(ids, c.id);
                    });
                  }}
                  aria-label={`Delete ${c.label}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger"
                >
                  <Trash2 size={18} strokeWidth={2} />
                </button>
              </div>

              {colorOpen === c.id && (
                <div className="flex flex-wrap gap-1 pb-3 pl-14">
                  {palette.map((p) => (
                    <button
                      key={p.fg}
                      onClick={() => categoryStore.update(c.id, { bg: p.bg, fg: p.fg })}
                      aria-label={`Use color ${p.fg}`}
                      aria-pressed={c.fg === p.fg}
                      className="flex size-11 items-center justify-center"
                    >
                      <span className="flex size-8 items-center justify-center rounded-full text-white" style={{ background: p.fg }}>
                        {c.fg === p.fg && <Check size={16} strokeWidth={2} />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
