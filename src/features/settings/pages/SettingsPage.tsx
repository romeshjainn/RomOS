import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bell, ClipboardX, ChevronLeft, ChevronRight, CircleHelp, Cloud, Coins, Download, Fingerprint, KeyRound,
  EyeOff, Home, LayoutGrid, Sparkles, SlidersHorizontal, Palette, LogOut, Lock, NotebookPen, ShieldCheck, ShieldOff, Target, Timer, Trash2, Type, Upload,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { FloatingTabBar } from '@/features/home/components/FloatingTabBar';
import { OptionList, PinPad, SettingsSheet, SheetButton, SheetToggle } from '../components/SettingsSheet';
import { BACKUP_PATH, BackupLogs, relativeTime, restoreBackup, runBackup, useBackupStatus } from '@/features/backup';
import { modules } from '@/app/moduleRegistry';
import { Avatar } from '../components/Avatar';
import { NAME_MAX, imageToAvatar, profileStore, useProfile } from '../profileStore';
import { seedMockData } from '../mockData';
import { eraseAll, exportAll, getPin, importAll, useSettings } from '../settingsStore';
import { biometricAvailable, biometricEnabled, disableBiometric, enableBiometric, hasPin, setupPin, verifyPin, weakPinReason } from '@/features/lock';

type Tone = { bg: string; fg: string };
const vault: Tone = { bg: 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)', fg: 'var(--color-mod-vault)' };
const money: Tone = { bg: 'color-mix(in srgb, var(--color-mod-money) 15%, transparent)', fg: 'var(--color-mod-money)' };
const notes: Tone = { bg: 'color-mix(in srgb, var(--color-mod-notes) 15%, transparent)', fg: 'var(--color-mod-notes)' };
const goals: Tone = { bg: 'color-mix(in srgb, var(--color-mod-goals) 15%, transparent)', fg: 'var(--color-mod-goals)' };
const events: Tone = { bg: 'color-mix(in srgb, var(--color-mod-events) 15%, transparent)', fg: 'var(--color-mod-events)' };
const links: Tone = { bg: 'color-mix(in srgb, var(--color-mod-links) 15%, transparent)', fg: 'var(--color-mod-links)' };
const neutral: Tone = { bg: 'var(--color-elevated)', fg: 'var(--color-ink)' };
const danger: Tone = { bg: 'color-mix(in srgb, var(--color-danger) 15%, transparent)', fg: 'var(--color-danger)' };

type SheetId =
  | 'pin' | 'bio' | 'profile' | 'startPage' | 'hiddenApps' | 'autoLock' | 'clipboard' | 'textSize' | 'summary' | 'money' | 'notes' | 'goals' | 'help' | 'privacy' | 'erase' | 'erasePin';

const SECTIONS: { id: string; title: string; sub: string; icon: LucideIcon; tone: Tone }[] = [
  { id: 'security', title: 'Security', sub: 'PIN, biometrics, auto-lock', icon: ShieldCheck, tone: vault },
  { id: 'appearance', title: 'Appearance', sub: 'Start page and text size', icon: Palette, tone: neutral },
  { id: 'apps', title: 'Apps', sub: 'Hide apps and module options', icon: LayoutGrid, tone: money },
  { id: 'notifications', title: 'Notifications', sub: 'Reminders and daily summary', icon: Bell, tone: events },
  { id: 'data', title: 'Data and backup', sub: 'Backup, export, import', icon: Cloud, tone: links },
  { id: 'advanced', title: 'Advanced', sub: 'Mock data and erase all data', icon: SlidersHorizontal, tone: danger },
  { id: 'about', title: 'About', sub: 'Help and privacy', icon: CircleHelp, tone: neutral },
];

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-6 pt-6">
      {title && <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-[0.8px] text-ink/70">{title}</h2>}
      <div className="rounded-xl border border-ink/5 bg-white px-4 shadow-card">{children}</div>
    </section>
  );
}

function Row({ icon: Icon, tone, title, sub, value, toggle, onToggle, onClick, danger: isDanger, first }: {
  icon: LucideIcon; tone: Tone; title: string; sub?: string; value?: string;
  toggle?: boolean; onToggle?: () => void; onClick?: () => void; danger?: boolean; first?: boolean;
}) {
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: tone.bg, color: tone.fg }}>
        <Icon size={20} strokeWidth={2} />
      </span>
      <span className="min-w-0 grow text-left">
        <span className={`block text-sm font-semibold ${isDanger ? 'text-danger' : ''}`}>{title}</span>
        {sub && <span className="block text-xs text-ink/70">{sub}</span>}
      </span>
      {value && <span className="text-[13px] text-ink/70">{value}</span>}
      {toggle === undefined ? (
        !isDanger && <ChevronRight size={16} strokeWidth={2} className="shrink-0 text-ink/70" />
      ) : (
        <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${toggle ? 'bg-ok' : 'bg-ink/10'}`}>
          <span className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform ${toggle ? 'translate-x-5' : ''}`} />
        </span>
      )}
    </>
  );
  const cls = `flex min-h-16 w-full items-center gap-3 ${first ? '' : 'border-t border-ink/10'}`;
  return toggle === undefined ? (
    <button onClick={onClick} className={cls}>{body}</button>
  ) : (
    <button role="switch" aria-checked={toggle} onClick={onToggle} className={cls}>{body}</button>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { section } = useParams();
  const sec = SECTIONS.find((x) => x.id === section);
  const { settings: s, patch, reset } = useSettings();
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState('');
  const [pinStep, setPinStep] = useState<{ current?: boolean; first?: string; error?: string }>({});
  const [bioOn, setBioOn] = useState(biometricEnabled);
  const [bioOk, setBioOk] = useState(false);
  useEffect(() => {
    void biometricAvailable().then(setBioOk);
  }, []);
  const profile = useProfile();
  const [draft, setDraft] = useState<{ name: string; photo?: string }>({ name: '' });
  const photoRef = useRef<HTMLInputElement>(null);
  const openProfile = () => {
    setDraft({ name: profile.name, photo: profile.photo });
    setSheet('profile');
  };
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const photo = await imageToAvatar(file);
      setDraft((d) => ({ ...d, photo }));
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not use that image');
    }
  };
  const saveProfile = () => {
    if (!draft.name.trim()) return setToast('Enter a name');
    profileStore.save(draft);
    close();
    setToast('Profile updated');
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const close = () => {
    setSheet(null);
    setPinStep({});
  };
  const pick = <K extends keyof typeof s>(key: K, value: (typeof s)[K]) => {
    patch({ [key]: value } as Partial<typeof s>);
    close();
  };

  const openPin = () => {
    setPinStep({ current: true });
    setSheet('pin');
  };

  const onPin = async (pin: string) => {
    if (pinStep.current) {
      if (await verifyPin(pin)) return setPinStep({});
      return setPinStep({ current: true, error: 'Wrong PIN. Try again.' });
    }
    if (!pinStep.first) {
      const weak = weakPinReason(pin);
      return setPinStep(weak ? { error: weak } : { first: pin });
    }
    if (pin !== pinStep.first) return setPinStep({ error: 'PINs did not match. Try again.' });
    try {
      await setupPin(pin);
    } catch (err) {
      close();
      return setToast(err instanceof Error ? err.message : 'Could not change PIN');
    }
    setBioOn(false);
    close();
    setToast('PIN updated');
  };

  const onBioToggle = () => {
    if (bioOn) {
      void disableBiometric();
      setBioOn(false);
      return setToast('Biometric unlock off');
    }
    setPinStep({});
    setSheet('bio');
  };

  const onBioPin = async (pin: string) => {
    try {
      if (await enableBiometric(pin)) {
        setBioOn(true);
        close();
        return setToast('Biometric unlock on');
      }
      setPinStep({ error: 'Wrong PIN. Try again.' });
    } catch {
      close();
      setToast('Could not enable biometrics');
    }
  };

  const lockNow = () => window.dispatchEvent(new Event('romos:lock'));

  const backup = useBackupStatus();
  const doRestore = async () => {
    if (backup.state === 'unavailable') return setToast('Restore works on your phone');
    if (!window.confirm('Replace current data with the saved backup?')) return;
    try {
      setToast((await restoreBackup()) ? 'Backup restored' : 'No backup to restore');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Restore failed');
    }
  };

  const doExport = async () => {
    try {
      setToast(`Exported to ${await exportAll()}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const doImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    try {
      const n = await importAll(files);
      setToast(`Imported ${n} items`);
      setTimeout(() => window.location.reload(), 900);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Import failed');
    }
  };

  const doMock = async () => {
    setToast('Adding mock data…');
    try {
      await seedMockData();
      setToast('Added 10 entries to every app');
    } catch {
      setToast('Could not add mock data');
    }
  };

  const doErase = () => {
    reset();
    close();
    void eraseAll();
  };

  return (
    <div className="relative mx-auto h-dvh max-w-[430px] overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-accent-soft opacity-80 blur-3xl" />
      <div className="pointer-events-none absolute -left-28 top-96 size-72 rounded-full bg-mod-links/15 opacity-70 blur-3xl" />

      <div className="relative h-full overflow-y-auto pb-36 [scrollbar-width:none]">
        <header className="px-6 pt-6">
          {sec && (
            <button onClick={() => navigate('/settings')} className="-ml-2 flex min-h-11 items-center text-base font-medium text-accent-strong">
              <ChevronLeft size={26} strokeWidth={2} />
              Settings
            </button>
          )}
          <h1 className="font-display text-title font-semibold tracking-[-0.8px]">{sec?.title ?? 'Settings'}</h1>
        </header>

        {!sec && (
        <section className="px-6 pt-5">
          <button onClick={openProfile} aria-label="Edit profile" className="flex w-full items-center gap-4 rounded-xl border border-ink/5 bg-white p-4 text-left shadow-card">
            <Avatar name={profile.name} photo={profile.photo} size={56} radius="rounded-lg" background={s.accent} />
            <span className="grow">
              <span className="block text-base font-semibold">{profile.name}</span>
              <span className="block text-xs text-ink/70">Local vault · {getPin() ? 'PIN set' : 'No PIN yet'}</span>
            </span>
            <span className="rounded-full bg-ok/15 px-3 py-1 text-xs font-semibold text-ok-text">Secured</span>
          </button>
        </section>
        )}

        {!sec &&
          [['security', 'appearance', 'apps'], ['notifications', 'data', 'advanced'], ['about']].map((ids) => (
            <Group key={ids[0]} title="">
              {ids.map((id, i) => {
                const x = SECTIONS.find((v) => v.id === id)!;
                return <Row key={id} first={i === 0} icon={x.icon} tone={x.tone} title={x.title} sub={x.sub} onClick={() => navigate(`/settings/${x.id}`)} />;
              })}
            </Group>
          ))}

        {sec?.id === 'security' && (
          <Group title="">
            {bioOk && <Row first icon={Fingerprint} tone={vault} title="Biometric unlock" sub="Fingerprint or face" toggle={bioOn} onToggle={onBioToggle} />}
            <Row first={!bioOk} icon={KeyRound} tone={vault} title="Change PIN" sub="6 digits" onClick={openPin} />
            <Row icon={Timer} tone={vault} title="Auto-lock" sub="Lock when app is idle" value={s.autoLock} onClick={() => setSheet('autoLock')} />
            <Row icon={ClipboardX} tone={vault} title="Clear clipboard" sub="After copying passwords, cards, IDs" value={s.clipboardClear} onClick={() => setSheet('clipboard')} />
            <Row icon={ShieldOff} tone={vault} title="Wipe vault on lock" sub="Remove decrypted logins from memory" toggle={s.wipeVaultOnLock} onToggle={() => patch({ wipeVaultOnLock: !s.wipeVaultOnLock })} />
            <Row icon={EyeOff} tone={vault} title="Allow screenshots" sub="Screenshots and screen recording" toggle={s.allowScreenshots} onToggle={() => patch({ allowScreenshots: !s.allowScreenshots })} />
          </Group>
        )}

        {sec?.id === 'appearance' && (
          <Group title="">
            <Row first icon={Home} tone={neutral} title="Start page" sub="Screen shown when the app opens" value={s.startPage} onClick={() => setSheet('startPage')} />
            <Row icon={Type} tone={neutral} title="Text size" sub="Applies across all modules" value={s.textSize} onClick={() => setSheet('textSize')} />
          </Group>
        )}

        {sec?.id === 'apps' && (
          <Group title="">
            <Row first icon={EyeOff} tone={neutral} title="Hide apps" sub="Hidden apps keep their data" value={s.hiddenApps.length ? `${s.hiddenApps.length} hidden` : 'None'} onClick={() => setSheet('hiddenApps')} />
            <Row icon={Lock} tone={vault} title="Vault" sub="Require unlock on open" toggle={s.vault} onToggle={() => patch({ vault: !s.vault })} />
            <Row icon={Coins} tone={money} title="Money Manager" sub="Hide balances" onClick={() => setSheet('money')} />
            <Row icon={NotebookPen} tone={notes} title="Notes" sub="Journal prompt and sort" value={s.notesSort} onClick={() => setSheet('notes')} />
            <Row icon={Target} tone={goals} title="Goal Tracker" sub="Weekly check-in day" value={s.checkinDay} onClick={() => setSheet('goals')} />
          </Group>
        )}

        {sec?.id === 'notifications' && (
          <Group title="">
            <Row first icon={Bell} tone={events} title="Reminders" sub="Tasks, events, expiries" toggle={s.remind} onToggle={() => patch({ remind: !s.remind })} />
            <Row icon={Timer} tone={events} title="Daily summary" sub="Morning digest" value={s.summary} onClick={() => setSheet('summary')} />
          </Group>
        )}

        {sec?.id === 'data' && (
          <Group title="">
            <Row
              first
              icon={Cloud}
              tone={links}
              title="Auto backup"
              sub={backup.state === 'unavailable' ? `Saves to ${BACKUP_PATH} on your phone` : `${BACKUP_PATH}${backup.lastAt ? ` · last ${relativeTime(backup.lastAt)}` : ''}`}
              toggle={s.backup}
              onToggle={() => {
                patch({ backup: !s.backup });
                if (!s.backup) setTimeout(() => void runBackup(true), 100);
              }}
            />
            <Row icon={Upload} tone={links} title="Restore from backup" sub={backup.state === 'error' ? backup.error : 'Reload data from the file above'} onClick={doRestore} />
            <Row icon={Download} tone={links} title="Export data" sub="Downloads a JSON file" onClick={doExport} />
            <input ref={importRef} type="file" multiple accept="application/json,.json,.romosfiles" onChange={doImport} className="hidden" />
            <Row icon={Upload} tone={links} title="Import data" sub="Restore from a RomOS JSON file" onClick={() => importRef.current?.click()} />
          </Group>
        )}
        {sec?.id === 'data' && <BackupLogs />}

        {sec?.id === 'about' && (
          <Group title="">
            <Row first icon={CircleHelp} tone={neutral} title="Help and feedback" onClick={() => setSheet('help')} />
            <Row icon={ShieldCheck} tone={neutral} title="Privacy" sub="Everything stays on this device" onClick={() => setSheet('privacy')} />
          </Group>
        )}

        {!sec && (
          <section className="px-6 pt-6">
            <div className="rounded-xl border border-ink/5 bg-white px-4 shadow-card">
              <Row first danger icon={LogOut} tone={danger} title="Lock now" onClick={lockNow} />
            </div>
            <p className="pt-6 text-center text-xs text-ink/70">RomOS 0.1.0</p>
          </section>
        )}
        {sec?.id === 'advanced' && (
          <>
            <Group title="">
              <Row first icon={Sparkles} tone={notes} title="Add mock data" sub="10 sample entries in each of the 9 apps" onClick={doMock} />
            </Group>
            <section className="px-6 pt-6">
              <div className="rounded-xl border border-ink/5 bg-white px-4 shadow-card">
                <Row first danger icon={Trash2} tone={danger} title="Delete all app data" sub="Cannot be undone" onClick={() => setSheet('erase')} />
              </div>
            </section>
          </>
        )}
      </div>

      <FloatingTabBar current="profile" />

      {toast && (
        <div role="status" className="absolute inset-x-0 bottom-28 z-50 flex justify-center px-6">
          <span className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(17,17,19,0.25)]">{toast}</span>
        </div>
      )}

      {sheet === 'profile' && (
        <SettingsSheet title="Edit profile" onClose={close}>
          <input ref={photoRef} type="file" accept="image/*" onChange={pickPhoto} className="hidden" />
          <button aria-label="Change picture" onClick={() => photoRef.current?.click()} className="mx-auto mb-4 block">
            <Avatar name={draft.name} photo={draft.photo} size={96} className="bg-accent-strong text-white" />
          </button>
          <div className="mb-2 flex justify-center gap-4 text-sm font-semibold">
            <button onClick={() => photoRef.current?.click()} className="min-h-11 px-2">Change picture</button>
            {draft.photo && <button onClick={() => setDraft((d) => ({ ...d, photo: undefined }))} className="min-h-11 px-2 text-danger">Remove</button>}
          </div>
          <label className="mt-2 flex h-14 items-center rounded-full bg-canvas px-5">
            <input
              value={draft.name}
              maxLength={NAME_MAX}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Your name"
              aria-label="Your name"
              className="min-w-0 grow bg-transparent text-base outline-none placeholder:text-ink/50"
            />
          </label>
          <SheetButton onClick={saveProfile}>Save</SheetButton>
          <SheetButton tone="ghost" onClick={close}>Cancel</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'pin' && (
        <SettingsSheet title={pinStep.current ? 'Enter current PIN' : pinStep.first ? 'Confirm PIN' : 'Enter new PIN'} onClose={close}>
          <PinPad subtitle={pinStep.current ? 'Confirm it is you.' : pinStep.first ? 'Enter the same 6 digits again.' : 'Choose 6 digits.'} error={pinStep.error} onComplete={(p) => void onPin(p)} />
          <SheetButton tone="ghost" onClick={close}>Cancel</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'bio' && (
        <SettingsSheet title="Enable biometric unlock" onClose={close}>
          <PinPad subtitle="Enter your PIN once to link your biometrics." error={pinStep.error} onComplete={(p) => void onBioPin(p)} />
          <SheetButton tone="ghost" onClick={close}>Cancel</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'hiddenApps' && (
        <SettingsSheet title="Hide apps" onClose={close}>
          <p className="text-sm text-ink/70">Hidden apps disappear from Home, Search and Insights. Their data stays safe on this device.</p>
          {modules.map((m) => (
            <SheetToggle
              key={m.id}
              label={m.title}
              on={s.hiddenApps.includes(m.id)}
              onToggle={() => {
                const hiding = !s.hiddenApps.includes(m.id);
                patch({
                  hiddenApps: hiding ? [...s.hiddenApps, m.id] : s.hiddenApps.filter((x) => x !== m.id),
                  ...(hiding && s.startPage === m.title ? { startPage: 'Home' } : {}),
                });
              }}
            />
          ))}
          <SheetButton onClick={close}>Done</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'startPage' && (
        <SettingsSheet title="Start page" onClose={close}>
          <OptionList options={['Home', ...modules.filter((m) => !s.hiddenApps.includes(m.id)).map((m) => m.title)]} value={s.startPage} onPick={(v) => pick('startPage', v)} />
        </SettingsSheet>
      )}
      {sheet === 'autoLock' && (
        <SettingsSheet title="Auto-lock" onClose={close}>
          <OptionList options={['30 sec', '1 min', '5 min', 'Never']} value={s.autoLock} onPick={(v) => pick('autoLock', v)} />
        </SettingsSheet>
      )}
      {sheet === 'clipboard' && (
        <SettingsSheet title="Clear clipboard" onClose={close}>
          <OptionList options={['Off', '15 sec', '30 sec', '1 min']} value={s.clipboardClear} onPick={(v) => pick('clipboardClear', v)} />
        </SettingsSheet>
      )}
      {sheet === 'textSize' && (
        <SettingsSheet title="Text size" onClose={close}>
          <OptionList options={['Small', 'Default', 'Large']} value={s.textSize} onPick={(v) => pick('textSize', v)} />
        </SettingsSheet>
      )}
      {sheet === 'summary' && (
        <SettingsSheet title="Daily summary" onClose={close}>
          <OptionList options={['Off', '7:00', '8:00', '9:00']} value={s.summary} onPick={(v) => pick('summary', v)} />
        </SettingsSheet>
      )}
      {sheet === 'money' && (
        <SettingsSheet title="Money Manager" onClose={close}>
          <SheetToggle label="Hide balances" sub="Mask amounts until tapped" on={s.hideBalances} onToggle={() => patch({ hideBalances: !s.hideBalances })} />
          <SheetButton onClick={close}>Done</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'notes' && (
        <SettingsSheet title="Notes" onClose={close}>
          <OptionList options={['Newest', 'Oldest', 'A to Z']} value={s.notesSort} onPick={(v) => patch({ notesSort: v })} />
          <SheetToggle label="Journal prompt" sub="Suggest a daily writing prompt" on={s.journalPrompt} onToggle={() => patch({ journalPrompt: !s.journalPrompt })} />
          <SheetButton onClick={close}>Done</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'goals' && (
        <SettingsSheet title="Weekly check-in day" onClose={close}>
          <OptionList options={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']} value={s.checkinDay} onPick={(v) => pick('checkinDay', v)} />
        </SettingsSheet>
      )}
      {sheet === 'help' && (
        <SettingsSheet title="Help and feedback" onClose={close}>
          <p className="text-sm text-ink/70">RomOS keeps your Vault, Money, Notes and Goals together. Tap any setting to change it, and your choices are saved automatically.</p>
          <SheetButton onClick={close}>Got it</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'privacy' && (
        <SettingsSheet title="Privacy" onClose={close}>
          <p className="text-sm text-ink/70">Everything you add stays on this device. Nothing is sent to a server, and you can export or erase it at any time from Data.</p>
          <SheetButton onClick={close}>Got it</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'erase' && (
        <SettingsSheet title="Erase all RomOS data?" onClose={close}>
          <p className="mb-4 text-sm text-ink/70">Logins, money, notes, goals, documents and links will be removed from this device. This cannot be undone.</p>
          <SheetButton tone="ghost" onClick={() => { close(); doExport(); }}>Export backup first</SheetButton>
          <SheetButton tone="danger" onClick={() => { if (!hasPin()) return doErase(); setPinStep({}); setSheet('erasePin'); }}>Erase everything</SheetButton>
          <SheetButton tone="ghost" onClick={close}>Cancel</SheetButton>
        </SettingsSheet>
      )}
      {sheet === 'erasePin' && (
        <SettingsSheet title="Confirm with your PIN" onClose={close}>
          <PinPad
            subtitle="Enter your PIN to erase all data."
            error={pinStep.error}
            onComplete={(p) => void verifyPin(p).then((ok) => (ok ? doErase() : setPinStep({ error: 'Wrong PIN. Try again.' })))}
          />
          <SheetButton tone="ghost" onClick={close}>Cancel</SheetButton>
        </SettingsSheet>
      )}
    </div>
  );
}
