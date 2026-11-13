import { useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';

export interface SwipeAction {
  label: string;
  icon: ReactNode;
  /** Tailwind classes for the action background and text colour. */
  className: string;
  onAction: () => void;
  /** Non-destructive actions only: also fires when the row is swiped all the way across. */
  fullSwipe?: boolean;
}

const W = 88;
const LOCK = 8;
const FULL = W * 2.1;
const EASE = 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)';

const rubber = (x: number, max: number) => (Math.abs(x) <= max ? x : Math.sign(x) * (max + (Math.abs(x) - max) * 0.25));

/**
 * Swipe-to-reveal row. Swipe right reveals `leading`, swipe left reveals `trailing`.
 * Vertical scroll is untouched (touch-action: pan-y); tap the row or an action to close.
 * Gesture runs on refs and transforms only, so it never re-renders mid-drag.
 */
export function SwipeRow({ leading, trailing, bg = 'bg-white', children }: { leading?: SwipeAction; trailing?: SwipeAction; bg?: string; children: ReactNode }) {
  const fg = useRef<HTMLDivElement>(null);
  const st = useRef({ id: -1, x: 0, y: 0, base: 0, dx: 0, axis: '' as '' | 'x' | 'y', moved: false, t: 0, v: 0 });
  const pos = useRef(0);
  const [open, setOpen] = useState<'l' | 'r' | null>(null);

  const place = (x: number, animate: boolean) => {
    pos.current = x;
    if (!fg.current) return;
    fg.current.style.transition = animate ? EASE : 'none';
    fg.current.style.transform = x ? `translate3d(${x}px,0,0)` : '';
  };

  const settle = (to: 'l' | 'r' | null) => {
    place(to === 'l' ? W : to === 'r' ? -W : 0, true);
    setOpen(to);
  };

  const run = (a: SwipeAction) => {
    settle(null);
    a.onAction();
  };

  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const s = st.current;
    s.id = e.pointerId;
    s.x = e.clientX;
    s.y = e.clientY;
    s.base = pos.current;
    s.axis = '';
    s.moved = false;
    s.t = e.timeStamp;
    s.v = 0;
  };

  const move = (e: PointerEvent) => {
    const s = st.current;
    if (e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.axis) {
      if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return;
      s.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (s.axis === 'x') e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (s.axis !== 'x') return;
    s.moved = true;
    const min = trailing ? -FULL : 0;
    const max = leading ? FULL : 0;
    const raw = Math.min(max + 40, Math.max(min - 40, s.base + dx));
    const x = rubber(raw, Math.max(Math.abs(min), max));
    s.v = (x - pos.current) / Math.max(1, e.timeStamp - s.t);
    s.t = e.timeStamp;
    s.dx = dx;
    place(x, false);
  };

  const up = (e: PointerEvent) => {
    const s = st.current;
    if (e.pointerId !== s.id) return;
    s.id = -1;
    if (s.axis !== 'x') return;
    const x = pos.current;
    if (x < -FULL * 0.9 && trailing?.fullSwipe) return run(trailing);
    if (x > FULL * 0.9 && leading?.fullSwipe) return run(leading);
    const flick = s.v;
    if (trailing && (x < -W * 0.45 || (flick < -0.5 && x < -12))) return settle('r');
    if (leading && (x > W * 0.45 || (flick > 0.5 && x > 12))) return settle('l');
    settle(null);
  };

  const cancel = (e: PointerEvent) => {
    if (e.pointerId !== st.current.id) return;
    st.current.id = -1;
    settle(open);
  };

  const hidden = (shown: boolean) => ({ 'aria-hidden': !shown, tabIndex: shown ? 0 : -1 });

  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-0 flex justify-between" aria-hidden={open === null}>
        {leading ? (
          <button type="button" onClick={() => run(leading)} {...hidden(open === 'l')} className={`flex w-[88px] flex-col items-center justify-center gap-1 text-xs font-semibold ${leading.className}`}>
            {leading.icon}
            {leading.label}
          </button>
        ) : <span />}
        {trailing ? (
          <button type="button" onClick={() => run(trailing)} {...hidden(open === 'r')} className={`flex w-[88px] flex-col items-center justify-center gap-1 text-xs font-semibold ${trailing.className}`}>
            {trailing.icon}
            {trailing.label}
          </button>
        ) : <span />}
      </div>
      <div
        ref={fg}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onClickCapture={(e) => {
          if (st.current.moved) {
            e.stopPropagation();
            e.preventDefault();
            st.current.moved = false;
          } else if (open) {
            e.stopPropagation();
            e.preventDefault();
            settle(null);
          }
        }}
        className={`relative touch-pan-y will-change-transform ${bg}`}
      >
        {children}
      </div>
    </div>
  );
}
