import { useState } from 'react';
import { useDirtyGuard, useIsDirty } from '@/app/useDirtyGuard';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Repeat } from 'lucide-react';
import { currentValue, inr, investments, invested, newId, removeWithUndo, saveItem } from '../data';
import type { Investment, InvestmentKind } from '../data';
import { Field, FormShell, Segmented, inputClass, withError } from './AddCardPage';
import { scrollToFirstError } from '@/components/common/FieldError';
import { cleanAmount, toAmount } from './MoneyPage';
import { usePersistReady } from '@/services/persist';

const days = Array.from({ length: 31 }, (_, i) => i + 1);

function AddInvestmentPageForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const existing = id ? investments.find((i) => i.id === id) : undefined;
  const [inv, setInv] = useState<Investment>(existing ?? { id: 'new', kind: 'mf', name: '', code: '', qty: 0, avg: 0, current: 0 });
  const [sipOn, setSipOn] = useState(!!existing?.sip);
  const [sip, setSip] = useState(existing?.sip ?? { amount: 0, day: 5 });
  const [raw, setRaw] = useState<{ qty?: string; avg?: string; current?: string; sip?: string }>({});
  const [tried, setTried] = useState(false);
  const guardedBack = useDirtyGuard(useIsDirty({ inv, sipOn, sip }), () => navigate(-1));

  if (id && !existing) return <Navigate to="/money" replace />;

  const patch = (p: Partial<Investment>) => setInv((i) => ({ ...i, ...p }));
  const amt = (key: 'qty' | 'avg' | 'current', whole = false) => ({
    value: raw[key] ?? (inv[key] || ''),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const s = whole ? e.target.value.replace(/\D/g, '') : cleanAmount(e.target.value);
      setRaw((r) => ({ ...r, [key]: s }));
      patch({ [key]: toAmount(s) });
    },
    inputMode: (whole ? 'numeric' : 'decimal') as 'numeric' | 'decimal',
  });
  const isMf = inv.kind === 'mf';
  const view = { ...inv, current: inv.current > 0 ? inv.current : inv.avg };
  const pnl = currentValue(view) - invested(view);
  const pct = invested(view) ? (pnl / invested(view)) * 100 : 0;
  const up = pnl >= 0;
  const done = () => navigate('/money', { replace: true });
  const all = {
    name: inv.name.trim() ? undefined : isMf ? 'Fund name is required' : 'Company name is required',
    qty: inv.qty > 0 ? undefined : isMf ? 'Enter units above 0' : 'Enter shares above 0',
    avg: inv.avg > 0 ? undefined : isMf ? 'Enter an NAV above 0' : 'Enter a price above 0',
    sip: isMf && sipOn && !(sip.amount > 0) ? 'Enter an amount above 0' : undefined,
  };
  const errs = tried ? all : ({} as Partial<typeof all>);
  const save = () => {
    setTried(true);
    if (Object.values(all).some(Boolean)) return scrollToFirstError();
    saveItem(investments, { ...inv, current: view.current, id: existing ? inv.id : newId('i'), sip: isMf && sipOn ? sip : undefined });
    done();
  };
  const del = () => {
    removeWithUndo(investments, inv.id, 'Holding deleted');
    done();
  };

  return (
    <FormShell
      onBack={guardedBack}
      title={existing ? 'Edit holding' : 'Add investment'}
      subtitle={existing ? 'Update your holding' : 'Track a mutual fund or stock'}
      saveLabel={existing ? 'Save changes' : 'Add investment'}
      onSave={save}
      onDelete={existing ? del : undefined}
    >
      <section className="px-6 pt-6">
        <div className="relative overflow-hidden rounded-[28px] border border-ink/5 bg-white p-5 shadow-card">
          <div className="pointer-events-none absolute -right-12 -top-16 size-44 rounded-full opacity-80 blur-3xl" style={{ background: up ? 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)' : 'color-mix(in srgb, var(--color-danger) 15%, transparent)' }} />
          <div className="relative">
            <p className="truncate text-sm font-medium text-ink/70">{inv.name || (isMf ? 'Fund name' : 'Stock name')}</p>
            <p className="mt-1 font-display text-[36px] font-semibold leading-[44px] tracking-[-1px]">{inr(currentValue(view))}</p>
            <span
              className="mt-2 inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold"
              style={up ? { background: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', color: 'var(--color-mod-money)' } : { background: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', color: 'var(--color-danger)' }}
            >
              {up ? <ArrowUpRight size={14} strokeWidth={2} /> : <ArrowDownRight size={14} strokeWidth={2} />}
              {up ? '+' : '−'}
              {inr(Math.abs(pnl))} · {Math.abs(pct).toFixed(1)}%
            </span>
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-ink/10 pt-4">
              <div>
                <span className="text-xs text-ink/70">Invested</span>
                <p className="mt-1 font-display text-base font-semibold">{inr(invested(view))}</p>
              </div>
              <div>
                <span className="text-xs text-ink/70">Current value</span>
                <p className="mt-1 font-display text-base font-semibold">{inr(currentValue(view))}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <form className="flex flex-col gap-6 px-6 pt-8" onSubmit={(e) => e.preventDefault()}>
        <Segmented<InvestmentKind>
          value={inv.kind}
          options={[
            { id: 'mf', label: 'Mutual fund' },
            { id: 'stock', label: 'Stock' },
          ]}
          onChange={(kind) => patch({ kind })}
        />

        <Field label={isMf ? 'Fund name' : 'Company name'} error={errs.name}>
          <input value={inv.name} onChange={(e) => patch({ name: e.target.value })} placeholder={isMf ? 'e.g. Parag Parikh Flexi Cap' : 'e.g. Reliance Industries'} className={withError(inputClass, errs.name)} />
        </Field>

        <Field label={isMf ? 'Fund house & plan' : 'Ticker & exchange'}>
          <input value={inv.code} onChange={(e) => patch({ code: e.target.value })} placeholder={isMf ? 'PPFAS · Direct Growth' : 'RELIANCE · NSE'} className={inputClass} />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label={isMf ? 'Units held' : 'Shares held'} hint={raw.qty !== undefined && inv.qty <= 0 ? 'Enter a quantity above 0' : undefined} error={errs.qty}>
            <input {...amt('qty', !isMf)} enterKeyHint="next" placeholder="0" className={withError(inputClass, errs.qty)} />
          </Field>
          <Field label={isMf ? 'Average NAV' : 'Average buy price'} hint={raw.avg !== undefined && inv.avg <= 0 ? 'Enter a price above 0' : undefined} error={errs.avg}>
            <input {...amt('avg')} enterKeyHint="next" placeholder="₹ 0" className={withError(inputClass, errs.avg)} />
          </Field>
        </div>

        <Field label={isMf ? 'Current NAV' : 'Current price'} hint="Leave empty to use the average price">
          <input {...amt('current')} enterKeyHint="done" placeholder="₹ 0" className={inputClass} />
        </Field>

        {isMf && (
          <div className="rounded-[28px] border border-ink/5 bg-white p-4 shadow-card">
            <button type="button" onClick={() => setSipOn(!sipOn)} aria-pressed={sipOn} className="flex min-h-12 w-full items-center gap-3 text-left">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent-strong">
                <Repeat size={22} strokeWidth={2} />
              </span>
              <span className="flex grow flex-col">
                <span className="text-base font-semibold leading-5">Monthly SIP</span>
                <span className="text-sm leading-5 text-ink/70">Track a recurring investment</span>
              </span>
              <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${sipOn ? 'bg-mod-money' : 'bg-ink/15'}`}>
                <span className={`size-6 rounded-full bg-white shadow transition-transform ${sipOn ? 'translate-x-6' : ''}`} />
              </span>
            </button>
            {sipOn && (
              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-ink/10 pt-4">
                <Field label="SIP amount" error={errs.sip}>
                  <input
                    value={raw.sip ?? (sip.amount || '')}
                    onChange={(e) => {
                      const s = e.target.value.replace(/\D/g, '');
                      setRaw((r) => ({ ...r, sip: s }));
                      setSip({ ...sip, amount: toAmount(s) });
                    }}
                    inputMode="numeric"
                    enterKeyHint="done"
                    placeholder="₹ 0"
                    className={withError(inputClass, errs.sip)}
                  />
                </Field>
                <Field label="SIP date">
                  <select value={sip.day} onChange={(e) => setSip({ ...sip, day: Number(e.target.value) })} className={inputClass}>
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {d} of every month
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </div>
        )}
      </form>
    </FormShell>
  );
}

export default function AddInvestmentPage() {
  const ready = usePersistReady();
  const { id } = useParams();
  if (id && !ready) return null;
  return <AddInvestmentPageForm />;
}
