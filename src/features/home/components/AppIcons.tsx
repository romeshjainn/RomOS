import type { ReactNode } from 'react';

type P = { size?: number; className?: string };

const Svg = ({ size = 44, className, children }: P & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
    {children}
  </svg>
);

const Grad = ({ id, a, b }: { id: string; a: string; b: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor={a} />
    <stop offset="1" stopColor={b} />
  </linearGradient>
);

export const VaultIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-vault" a="#9fd0fb" b="#3f8fe0" /></defs>
    <path d="M24 5 8 11v12c0 10 6.5 17 16 20 9.5-3 16-10 16-20V11L24 5Z" fill="url(#ai-vault)" stroke="#2f7bd6" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M24 10 13 14v9c0 7.5 4.5 12.5 11 15.2V10Z" fill="#fff" opacity=".22" />
    <circle cx="24" cy="21.5" r="4.2" fill="#2a5db0" />
    <path d="M22.4 24h3.2l1 8h-5.2l1-8Z" fill="#2a5db0" />
  </Svg>
);

export const MoneyIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-money" a="#52d49a" b="#1a9c68" /></defs>
    <path d="M10 12h24a3 3 0 0 1 3 3v2" stroke="#157a52" strokeWidth="2.5" strokeLinecap="round" />
    <rect x="6" y="14" width="36" height="27" rx="6" fill="url(#ai-money)" stroke="#157a52" strokeWidth="2.5" />
    <path d="M32 24h10v9H32a4.5 4.5 0 0 1 0-9Z" fill="#7be3b4" stroke="#157a52" strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="33" cy="28.5" r="1.8" fill="#157a52" />
  </Svg>
);

export const TasksIcon = (p: P) => (
  <Svg {...p}>
    <g stroke="#7b6ef0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 11 3 3 5-6" />
      <path d="m6 24 3 3 5-6" />
      <path d="m6 37 3 3 5-6" />
    </g>
    <g stroke="#a99cf6" strokeWidth="3.5" strokeLinecap="round">
      <path d="M22 11h20M22 24h20M22 37h20" />
    </g>
  </Svg>
);

export const EventsIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-events" a="#ff9db3" b="#ec5577" /></defs>
    <rect x="6" y="9" width="36" height="33" rx="7" fill="#fff" stroke="#e0436a" strokeWidth="2.5" />
    <path d="M6 16a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v4H6v-4Z" fill="url(#ai-events)" />
    <path d="M15 5v8M33 5v8" stroke="#e0436a" strokeWidth="3" strokeLinecap="round" />
    <g fill="#f0678a">
      <circle cx="15" cy="27" r="2" /><circle cx="24" cy="27" r="2" /><circle cx="33" cy="27" r="2" />
      <circle cx="15" cy="35" r="2" /><circle cx="24" cy="35" r="2" /><circle cx="33" cy="35" r="2" />
    </g>
  </Svg>
);

export const NotesIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-notes" a="#ffe3a6" b="#ffb24d" /></defs>
    <path d="M12 5h17l9 9v27a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z" fill="url(#ai-notes)" stroke="#f0942a" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M29 5v7a2 2 0 0 0 2 2h7" stroke="#f0942a" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M16 24h16M16 31h10" stroke="#f0942a" strokeWidth="2.8" strokeLinecap="round" />
  </Svg>
);

export const LinksIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-links" a="#6fe0e0" b="#12a8b5" /></defs>
    <rect x="3" y="22" width="26" height="12" rx="6" transform="rotate(-45 16 28)" fill="#d8f6f7" stroke="url(#ai-links)" strokeWidth="4" />
    <rect x="19" y="14" width="26" height="12" rx="6" transform="rotate(-45 32 20)" fill="#d8f6f7" stroke="url(#ai-links)" strokeWidth="4" />
  </Svg>
);

export const DocumentsIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-docs" a="#8fc4fa" b="#3d87e0" /></defs>
    <path d="M5 13a4 4 0 0 1 4-4h10l5 5h15a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V13Z" fill="#cfe4fc" stroke="#2f7bd6" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M5 22a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V22Z" fill="url(#ai-docs)" stroke="#2f7bd6" strokeWidth="2.5" strokeLinejoin="round" />
  </Svg>
);

export const GoalsIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-goals" a="#ffc36b" b="#f28a1e" /></defs>
    <circle cx="21" cy="27" r="16" fill="#fff" stroke="url(#ai-goals)" strokeWidth="4" />
    <circle cx="21" cy="27" r="9" fill="#fff" stroke="url(#ai-goals)" strokeWidth="4" />
    <circle cx="21" cy="27" r="3.5" fill="#f28a1e" />
    <path d="m22 26 16-16" stroke="#e2711a" strokeWidth="3" strokeLinecap="round" />
    <path d="m33 6 .5 6.5L40 13l5-5-5 .5L39.5 3 33 6Z" fill="#f28a1e" />
  </Svg>
);

export const IdeasIcon = (p: P) => (
  <Svg {...p}>
    <defs><Grad id="ai-ideas" a="#c7b3ff" b="#8a5ce6" /></defs>
    <path d="M24 5a14 14 0 0 0-8 25.5V34h16v-3.5A14 14 0 0 0 24 5Z" fill="#efe8ff" stroke="url(#ai-ideas)" strokeWidth="3" strokeLinejoin="round" />
    <path d="M18 38h12M20 42.5h8" stroke="#8a5ce6" strokeWidth="3" strokeLinecap="round" />
    <path d="M20 28v-6l4 3 4-3v6" stroke="#8a5ce6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 14l3 2M42 14l-3 2M4 25h4M40 25h4" stroke="#b79cf0" strokeWidth="2.5" strokeLinecap="round" />
  </Svg>
);

export const SparkleIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <path d="M12 2c.7 5.6 3.4 9.3 10 10-6.6.7-9.3 4.4-10 10-.7-5.6-3.4-9.3-10-10 6.6-.7 9.3-4.4 10-10Z" fill="#1d2747" stroke="#1d2747" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M12 7.5c.4 2.6 1.9 4 4.5 4.5-2.6.5-4.1 1.9-4.5 4.5-.4-2.6-1.9-4-4.5-4.5 2.6-.5 4.1-1.9 4.5-4.5Z" fill="#fff" />
  </svg>
);

export const ScanIcon = ({ size = 24, className }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M7 12h10" stroke="#1d2747" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const MountainArt = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 260 120" fill="none" className={className} aria-hidden>
    <defs>
      <linearGradient id="ma-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9a8" /><stop offset="1" stopColor="#ffe9cf" stopOpacity="0" /></linearGradient>
      <linearGradient id="ma-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9cfe8" /><stop offset="1" stopColor="#dfe9f6" /></linearGradient>
      <linearGradient id="ma-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fb0d6" /><stop offset="1" stopColor="#cddcee" /></linearGradient>
    </defs>
    <circle cx="150" cy="52" r="26" fill="url(#ma-sun)" />
    <path d="M20 110 78 52l24 24 30-38 50 48 56-36v80H20Z" fill="url(#ma-far)" />
    <path d="M60 120 120 74l36 24 44-34 60 40v16H60Z" fill="url(#ma-near)" />
    <g fill="#7d9fc9">
      <path d="M232 18l12 26h-6l10 22h-8l10 24h-36l10-24h-8l10-22h-6l12-26Z" />
      <path d="M205 56l9 20h-5l8 18h-26l8-18h-5l9-20Z" opacity=".8" />
    </g>
  </svg>
);
