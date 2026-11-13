import { vaultStore } from '@/features/vault/vaultStore';
import { bankAccounts, investments, newId, saveItem, savedCards } from '@/features/money/data';
import { tasksStore } from '@/features/tasks/data';
import { eventsStore } from '@/features/events/data';
import { notesStore } from '@/features/notes/data';
import { documentsStore } from '@/features/documents/data';
import { goalsStore } from '@/features/goals/data';
import { decisionsStore, ideasStore } from '@/features/ideas/data';
import { linksStore } from '@/features/links/data';
import type { Priority, Repeat } from '@/features/tasks/types';
import type { CalEntry } from '@/features/events/types';
import type { DocItem } from '@/features/documents/types';
import type { Goal } from '@/features/goals/types';

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const ago = (days: number) => Date.now() - days * DAY;
const id = () => crypto.randomUUID();

function seedVault() {
  const rows: [string, string, string, string, string, boolean, string][] = [
    ['Google', 'romesh.demo@gmail.com', 'Gx7#pLq2!vR9', 'https://accounts.google.com', 'email', true, 'Primary account. Recovery phone linked.'],
    ['GitHub', 'romesh-dev', 'gh_Tq8$mN4wZ!2k', 'https://github.com/login', 'dev', true, 'Personal and open-source work.'],
    ['Netflix', 'romesh.demo@gmail.com', 'Nf!ix2024Chill', 'https://www.netflix.com/login', 'entertainment', false, 'Family plan, shared with two people.'],
    ['HDFC NetBanking', '48291736', 'Hd#fc9081Safe!x', 'https://netbanking.hdfcbank.com', 'finance', true, 'Customer ID, not account number.'],
    ['Amazon', 'romesh.demo@gmail.com', 'Amz0n$hop77Q', 'https://www.amazon.in/ap/signin', 'shopping', false, 'Prime renews every March.'],
    ['Instagram', 'romesh.explores', 'Ig_pho70s!Zz81', 'https://www.instagram.com/accounts/login', 'social', false, ''],
    ['Steam', 'romesh_plays', 'St3am!Gam3r#55', 'https://store.steampowered.com/login', 'gaming', true, 'Steam Guard on phone.'],
    ['Slack Workspace', 'romesh@studio.example', 'Sl@ck-W0rk-2025!', 'https://studio.slack.com', 'work', true, 'Design team workspace.'],
    ['Zerodha Kite', 'ZX4821', 'Kt#Trade8812!ab', 'https://kite.zerodha.com', 'finance', true, 'TOTP in authenticator app.'],
    ['Spotify', 'romesh.demo@gmail.com', 'Sp0tify!Beats91', 'https://accounts.spotify.com', 'entertainment', false, 'Premium individual plan.'],
  ];
  rows.forEach(([name, username, password, url, category, twoFA, notes], i) =>
    vaultStore.add({
      id: id(),
      name,
      username,
      password,
      url,
      twoFA,
      favorite: i < 3,
      createdAt: ago(60 - i * 5),
      category,
      linkedEmails: ['romesh.demo@gmail.com'],
      phones: ['+91 98765 43210'],
      notes,
    }),
  );
}

function seedMoney() {
  const accounts = [
    { bankId: 'hdfc', kind: 'Savings', last4: '4821', accountNumber: '50100248294821', ifsc: 'HDFC0001234', branch: 'Indiranagar, Bengaluru', balance: 148250 },
    { bankId: 'icici', kind: 'Salary', last4: '7733', accountNumber: '000401557733', ifsc: 'ICIC0000004', branch: 'MG Road, Bengaluru', balance: 86400 },
    { bankId: 'sbi', kind: 'Savings', last4: '0912', accountNumber: '31245680912', ifsc: 'SBIN0000813', branch: 'Koramangala, Bengaluru', balance: 23150 },
  ];
  accounts.forEach((a, i) =>
    saveItem(bankAccounts, {
      id: newId('b'),
      ...a,
      debitCard: i < 2 ? { product: i ? 'Platinum Debit' : 'Millennia Debit', last4: `${3300 + i * 411}`, number: `4012 8888 8888 ${3300 + i * 411}`, cvv: '123', pin: '4821', holder: 'ROMESH', network: i ? 'Mastercard' : 'Visa', expiry: '08/29' } : undefined,
    }),
  );
  const cards = [
    { bankId: 'hdfc', product: 'Regalia Gold', type: 'Credit' as const, last4: '1102', network: 'Visa', expiry: '11/28', limit: 300000, outstanding: 42800, billingDay: 12, dueDay: 2 },
    { bankId: 'axis', product: 'Magnus', type: 'Credit' as const, last4: '8890', network: 'Mastercard', expiry: '03/30', limit: 500000, outstanding: 118500, billingDay: 20, dueDay: 10 },
    { bankId: 'amex', product: 'Platinum Travel', type: 'Credit' as const, last4: '6001', network: 'Amex', expiry: '06/27', limit: 200000, outstanding: 9400, billingDay: 5, dueDay: 25 },
  ];
  cards.forEach((c) => saveItem(savedCards, { id: newId('c'), number: `5241 8100 0000 ${c.last4}`, cvv: '456', pin: '', holder: 'ROMESH', ...c }));
  const inv: [string, 'mf' | 'stock', string, number, number, number, { amount: number; day: number }?][] = [
    ['Nifty 50 Index Fund', 'mf', 'UTI-NIFTY', 412.5, 128.4, 154.2, { amount: 10000, day: 5 }],
    ['Parag Parikh Flexi Cap', 'mf', 'PPFAS', 240.8, 62.1, 81.7, { amount: 5000, day: 10 }],
    ['Reliance Industries', 'stock', 'RELIANCE', 25, 2410, 2895],
    ['Infosys', 'stock', 'INFY', 40, 1385, 1612],
  ];
  inv.forEach(([name, kind, code, qty, avg, current, sip]) => saveItem(investments, { id: newId('i'), kind, name, code, qty, avg, current, sip }));
}

function seedTasks() {
  const projects = [
    tasksStore.saveProject({ name: 'Home', color: '#2fb47f' }),
    tasksStore.saveProject({ name: 'Work', color: '#6a5fe0' }),
    tasksStore.saveProject({ name: 'Health', color: '#f08a3c' }),
  ];
  const rows: [string, string, number, Priority, number | undefined, string | undefined, Repeat, boolean, string[]][] = [
    ['Pay electricity bill', 'Check the meter reading first.', 0, 3, -1, '10:00', 'monthly', false, []],
    ['Ship design review deck', 'Slides 1–12 need final copy.', 1, 3, 0, '16:30', 'none', false, ['Final copy', 'Export PDF', 'Send to team']],
    ['Book dentist appointment', 'Prefer a morning slot.', 2, 2, 2, undefined, 'none', false, []],
    ['Water the plants', '', 0, 1, 1, '08:00', 'weekly', false, []],
    ['Plan weekend trip', 'Coorg or Gokarna.', undefined as unknown as number, 1, 6, undefined, 'none', false, ['Pick dates', 'Book stay']],
    ['Renew car insurance', 'Compare two quotes.', 0, 2, 12, undefined, 'yearly', false, []],
    ['Morning run', '5 km easy pace.', 2, 2, 0, '06:30', 'daily', false, []],
    ['Reply to client emails', '', 1, 2, -2, undefined, 'none', false, []],
    ['Clean workspace', 'Cables and desk.', 0, 0, undefined, undefined, 'none', true, []],
    ['Read chapter 4', 'Notes in the Learning folder.', undefined as unknown as number, 1, 20, undefined, 'none', false, []],
  ];
  rows.forEach(([title, notes, p, priority, due, time, repeat, done, subs]) =>
    tasksStore.saveTask({
      title,
      notes,
      projectId: typeof p === 'number' ? projects[p].id : undefined,
      priority,
      due: due === undefined ? undefined : iso(due),
      time: due === undefined ? undefined : time,
      repeat: due === undefined ? 'none' : repeat,
      done,
      completedAt: done ? ago(1) : undefined,
      completions: done ? [ago(1)] : [],
      subtasks: subs.map((t, i) => ({ id: id(), title: t, done: i === 0 })),
    }),
  );
}

function seedEvents() {
  const rows: Omit<CalEntry, 'id'>[] = [
    { title: 'Design sync', kind: 'event', date: iso(0), time: '11:00', endTime: '11:45', repeat: 'weekly', remind: 'day', notes: 'Weekly with the product team.', location: 'Meeting room 3' },
    { title: 'Mom’s birthday', kind: 'birthday', date: '1968-' + iso(9).slice(5), repeat: 'yearly', remind: '1w', notes: 'Order the cake in advance.' },
    { title: 'Pay credit card bill', kind: 'reminder', date: iso(2), repeat: 'monthly', remind: '1d', notes: 'HDFC Regalia, due on the 2nd.' },
    { title: 'Passport appointment', kind: 'important', date: iso(14), time: '09:30', endTime: '10:30', repeat: 'none', remind: '1d', notes: 'Carry originals and two photos.', location: 'Passport Seva Kendra' },
    { title: 'Dinner with Arjun', kind: 'event', date: iso(3), time: '20:00', endTime: '22:00', repeat: 'none', remind: 'day', notes: 'Try the new ramen place.', location: 'Indiranagar' },
    { title: 'Anniversary', kind: 'important', date: iso(21), repeat: 'yearly', remind: '1w', notes: 'Book a table by Monday.' },
    { title: 'Gym session', kind: 'event', date: iso(1), time: '07:00', endTime: '08:00', repeat: 'weekly', interval: 1, remind: 'day', notes: 'Leg day.', location: 'Cult Fit' },
    { title: 'Priya’s birthday', kind: 'birthday', date: '1995-' + iso(30).slice(5), repeat: 'yearly', remind: '1d', notes: 'She likes books.' },
    { title: 'Quarterly review', kind: 'event', date: iso(7), time: '15:00', endTime: '16:30', repeat: 'none', remind: '1d', notes: 'Prepare metrics summary.', location: 'Zoom' },
    { title: 'Renew domain', kind: 'reminder', date: iso(45), repeat: 'yearly', remind: '1w', notes: 'romos.example, auto-renew is off.' },
  ];
  rows.forEach((r) => eventsStore.save(r));
}

function seedNotes() {
  const note = (title: string, body: string, category: string, pinned = false) => notesStore.save({ kind: 'note', title, body, category, pinned });
  note('Product ideas for Q1', '## Themes\n- Faster onboarding\n- **Offline** first\n- Smarter reminders\n\n> Keep it simple.', 'Work', true);
  note('Grocery list', '- Oats\n- Almond milk\n- Spinach\n- Eggs\n- Coffee beans', 'Personal');
  note('Meeting notes: design review', '**Attendees:** Asha, Dev, Me\n\n1. Typography needs more contrast\n2. Cards feel heavy\n3. Ship the dark theme', 'Work');
  note('Books to read', '- Atomic Habits\n- The Design of Everyday Things\n- Deep Work', 'General');
  note('Packing checklist', '- Passport\n- Charger\n- Sunscreen\n- Camera\n- Notebook', 'Personal');
  [
    [0, 4, 'Productive morning. Finished the review deck before lunch and went for a long walk.'],
    [1, 3, 'Slow start, but the evening was good. Cooked dinner and called home.'],
    [2, 5, 'Best day this week. Great run, great focus, great food.'],
  ].forEach(([d, mood, body]) => notesStore.save({ kind: 'journal', title: '', body: body as string, category: 'Personal', pinned: false, date: iso(-(d as number)), mood: mood as number }));
  notesStore.save({ kind: 'snippet', title: 'Debounce helper', body: 'export const debounce = (fn, ms = 300) => {\n  let t;\n  return (...a) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...a), ms);\n  };\n};', category: 'Work', pinned: false, language: 'JavaScript' });
  notesStore.save({ kind: 'snippet', title: 'Active users query', body: 'SELECT COUNT(DISTINCT user_id)\nFROM sessions\nWHERE started_at > NOW() - INTERVAL \'7 days\';', category: 'Work', pinned: false, language: 'SQL' });
}

function seedDocuments() {
  const rows: Omit<DocItem, 'id' | 'files'>[] = [
    { kind: 'aadhaar', title: 'Aadhaar Card', holder: 'Romesh', number: '4821 7733 0912', issuer: 'UIDAI', issueDate: '2016-04-12', notes: 'Linked to mobile.', linkedMobile: '+91 98765 43210', remind: false, favorite: true },
    { kind: 'pan', title: 'PAN Card', holder: 'Romesh', number: 'ABCDE1234F', issuer: 'Income Tax Department', issueDate: '2014-08-03', notes: '', linkedEmail: 'romesh.demo@gmail.com', remind: false, favorite: true },
    { kind: 'passport', title: 'Passport', holder: 'Romesh', number: 'N1234567', issuer: 'Passport Seva, Bengaluru', issueDate: '2016-09-20', expiryDate: iso(120), notes: 'Renewal needed soon.', remind: true },
    { kind: 'licence', title: 'Driving Licence', holder: 'Romesh', number: 'KA01 20190012345', issuer: 'RTO Bengaluru', issueDate: '2019-02-14', expiryDate: iso(2400), notes: 'LMV and two-wheeler.', remind: true },
    { kind: 'voter', title: 'Voter ID', holder: 'Romesh', number: 'XYZ1234567', issuer: 'Election Commission of India', issueDate: '2017-01-25', notes: '', remind: false },
    { kind: 'insurance', title: 'Health Insurance', holder: 'Romesh', number: 'POL-88210934', issuer: 'Star Health', issueDate: iso(-300), expiryDate: iso(65), notes: 'Family floater, ₹10L cover.', linkedEmail: 'romesh.demo@gmail.com', remind: true },
    { kind: 'insurance', title: 'Car Insurance', holder: 'Romesh', number: 'MOT-5521098', issuer: 'ICICI Lombard', issueDate: iso(-340), expiryDate: iso(12), notes: 'Zero depreciation add-on.', remind: true },
    { kind: 'certificate', title: 'Degree Certificate', holder: 'Romesh', number: 'BTECH-2015-0442', issuer: 'VTU', issueDate: '2015-07-30', notes: 'B.Tech, Computer Science.', remind: false },
    { kind: 'certificate', title: 'AWS Cloud Practitioner', holder: 'Romesh', number: 'AWS-CCP-7782', issuer: 'Amazon Web Services', issueDate: iso(-500), expiryDate: iso(-20), notes: 'Expired. Re-certify.', remind: true },
    { kind: 'other', title: 'Rental Agreement', holder: 'Romesh', number: 'RA-2024-118', issuer: 'Landlord', issueDate: iso(-200), expiryDate: iso(165), notes: '11-month agreement.', remind: true },
  ];
  rows.forEach((r) => documentsStore.save({ ...r, files: [] }));
}

function seedGoals() {
  const steps = (...t: string[]) => t.map((title, i) => ({ id: id(), title, done: i < Math.ceil(t.length / 2) }));
  const rows: Omit<Goal, 'id' | 'createdAt'>[] = [
    { title: 'Save ₹5L emergency fund', area: 'financial', why: 'Peace of mind for any surprise.', targetDate: iso(240), mode: 'number', steps: [], start: 0, current: 185000, target: 500000, unit: '₹', status: 'active', log: [{ at: ago(60), value: 60000 }, { at: ago(30), value: 120000, note: 'Bonus added' }, { at: ago(3), value: 185000 }] },
    { title: 'Read 24 books this year', area: 'learning', why: 'Reading makes me sharper and calmer.', targetDate: iso(200), mode: 'number', steps: [], start: 0, current: 11, target: 24, unit: 'books', status: 'active', log: [{ at: ago(80), value: 4 }, { at: ago(40), value: 8 }, { at: ago(5), value: 11 }] },
    { title: 'Run a half marathon', area: 'health', why: 'Build endurance and discipline.', targetDate: iso(150), mode: 'steps', steps: steps('Run 5 km', 'Run 10 km', 'Run 15 km', 'Run 21 km'), status: 'active' },
    { title: 'Launch RomOS beta', area: 'career', why: 'Ship something I’m proud of.', targetDate: iso(75), mode: 'steps', steps: steps('Finish core modules', 'Polish animations', 'Test on devices', 'Invite 20 testers', 'Publish'), status: 'active' },
    { title: 'Lose 6 kg', area: 'health', why: 'Feel lighter and more energetic.', targetDate: iso(120), mode: 'number', steps: [], start: 78, current: 75, target: 72, unit: 'kg', status: 'active', log: [{ at: ago(45), value: 78 }, { at: ago(20), value: 76.5 }, { at: ago(2), value: 75 }] },
    { title: 'Learn Spanish basics', area: 'learning', why: 'For the trip next year.', targetDate: iso(300), mode: 'steps', steps: steps('Greetings', 'Numbers', 'Food and ordering', 'Travel phrases'), status: 'paused' },
    { title: 'Get promoted to Senior', area: 'career', why: 'Growth and bigger scope.', targetDate: iso(180), mode: 'steps', steps: steps('Lead a project', 'Mentor a junior', 'Present at all-hands'), status: 'active' },
    { title: 'Meditate 30 days in a row', area: 'personal', why: 'A calmer mind.', targetDate: iso(10), mode: 'number', steps: [], start: 0, current: 30, target: 30, unit: 'days', status: 'achieved', achievedAt: ago(1), log: [{ at: ago(20), value: 10 }, { at: ago(10), value: 20 }, { at: ago(1), value: 30 }] },
    { title: 'Visit family in Kochi', area: 'personal', why: 'It has been too long.', targetDate: iso(50), mode: 'steps', steps: steps('Pick dates', 'Book train', 'Plan gifts'), status: 'active' },
    { title: 'Invest ₹3L in index funds', area: 'financial', why: 'Long-term wealth through SIPs.', targetDate: iso(330), mode: 'number', steps: [], start: 0, current: 90000, target: 300000, unit: '₹', status: 'active', log: [{ at: ago(90), value: 30000 }, { at: ago(30), value: 60000 }, { at: ago(2), value: 90000 }] },
  ];
  rows.forEach((g) => goalsStore.save(g));
}

function seedIdeas() {
  const rows: [string, string, string[], 'new' | 'exploring' | 'parked', number][] = [
    ['Habit tracker widget', 'A home-screen widget showing today’s streaks at a glance.', ['app', 'widget'], 'exploring', 4],
    ['Weekly money review', 'Auto-generated summary of spending every Sunday.', ['money', 'automation'], 'new', 5],
    ['Voice notes in Notes', 'Record and transcribe quick thoughts.', ['notes', 'ai'], 'new', 3],
    ['Shared vault for family', 'Let trusted family members access chosen logins.', ['vault', 'security'], 'parked', 3],
    ['Reading list from Links', 'Turn saved articles into a calm reading queue.', ['links', 'reading'], 'exploring', 4],
    ['Travel planner', 'Combine events, documents and money into trip views.', ['travel'], 'new', 4],
    ['Focus timer for tasks', 'Pomodoro tied to the current task.', ['tasks', 'focus'], 'new', 2],
    ['Monthly life report', 'A beautiful recap across all modules.', ['insights', 'design'], 'exploring', 5],
    ['Home screen themes', 'Accent colours and icon styles.', ['design'], 'parked', 2],
    ['Receipt scanner', 'Scan receipts and attach them to expenses.', ['money', 'camera'], 'new', 3],
  ];
  rows.forEach(([title, details, tags, status, rating]) => ideasStore.save({ title, details, tags, status, rating }));
  const opt = (name: string, pros: string, cons: string, score: number) => ({ id: id(), name, pros, cons, score });
  [
    { question: 'Which laptop should I buy?', context: 'Mostly design and light coding.', options: [opt('MacBook Air M3', '- Light\n- Great battery', '- Costly', 4), opt('ThinkPad X1', '- Great keyboard\n- Repairable', '- Weaker battery', 3)], pick: 0, reasoning: 'Battery and display matter most.', outcome: '', verdict: undefined },
    { question: 'Move to a new apartment?', context: 'Lease ends in 5 months.', options: [opt('Stay', '- No hassle', '- Rent rises', 3), opt('Move closer to office', '- Shorter commute', '- Moving costs\n- Higher deposit', 4)], pick: undefined, reasoning: '', outcome: '' },
    { question: 'Freelance or full-time next year?', context: 'Balancing stability and freedom.', options: [opt('Full-time', '- Steady pay', '- Less flexible', 3), opt('Freelance', '- Freedom', '- Irregular income', 3)], pick: 0, reasoning: 'Stability first for now.', outcome: 'Happy with the choice so far.', verdict: 'good' as const },
  ].forEach((d) =>
    decisionsStore.save({
      question: d.question,
      context: d.context,
      options: d.options,
      chosenId: d.pick === undefined ? undefined : d.options[d.pick].id,
      reasoning: d.reasoning,
      decidedOn: d.pick === undefined ? undefined : iso(-10),
      reviewOn: iso(30),
      outcome: d.outcome,
      verdict: d.verdict,
      remind: true,
    }),
  );
}

function seedLinks() {
  const rows: [string, string, string, string[], boolean, string, string, 'video' | 'article' | 'code' | 'docs' | 'music' | 'shopping' | 'social'][] = [
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'Design systems in 20 minutes', 'A quick tour of tokens, components and patterns.', ['design', 'learning'], true, 'YouTube', 'Design Channel', 'video'],
    ['https://developer.mozilla.org/en-US/docs/Web/CSS', 'CSS reference', 'Complete CSS documentation.', ['dev', 'reference'], true, 'MDN', 'Mozilla', 'docs'],
    ['https://github.com/facebook/react', 'facebook/react', 'The library for web and native user interfaces.', ['dev', 'react'], false, 'GitHub', 'Meta', 'code'],
    ['https://www.nngroup.com/articles/ten-usability-heuristics', '10 Usability Heuristics', 'Classic principles for interaction design.', ['ux', 'reading'], false, 'NN/g', 'Jakob Nielsen', 'article'],
    ['https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS', 'Chill focus playlist', 'Lo-fi beats for deep work.', ['music', 'focus'], false, 'Spotify', '', 'music'],
    ['https://www.amazon.in/dp/B0C1234567', 'Mechanical keyboard', 'Wishlist item for the desk setup.', ['wishlist'], false, 'Amazon', '', 'shopping'],
    ['https://www.figma.com/community', 'Figma Community', 'Templates and plugins for design work.', ['design', 'tools'], true, 'Figma', '', 'docs'],
    ['https://www.smashingmagazine.com/category/ux-design', 'Smashing Magazine: UX', 'Articles on practical UX design.', ['ux', 'reading'], false, 'Smashing Magazine', '', 'article'],
    ['https://www.youtube.com/watch?v=9bZkp7q19f0', 'Morning mobility routine', '10 minutes to start the day.', ['health'], false, 'YouTube', 'Fit Daily', 'video'],
    ['https://vitejs.dev/guide', 'Vite guide', 'Getting started with Vite.', ['dev', 'tools'], false, 'Vite', '', 'docs'],
  ];
  rows.forEach(([url, title, description, tags, pinned, siteName, author, category], i) => linksStore.save({ url, title, description, tags, pinned, siteName, author: author || undefined, category, createdAt: ago(i + 1) }));
}

export async function seedMockData() {
  await vaultStore.unlock().catch(() => undefined);
  seedVault();
  seedMoney();
  seedTasks();
  seedEvents();
  seedNotes();
  seedDocuments();
  seedGoals();
  seedIdeas();
  seedLinks();
}
