import { useRef } from 'react';
import type { PointerEvent } from 'react';

const EASE = 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Drag-down-to-dismiss for bottom sheets. Spread `grab` on the handle/header zone only,
 * so scrolling the sheet body is never affected. Runs on refs and transforms; no re-renders.
 */
export function useDragDismiss(onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const s = useRef({ id: -1, y: 0, dy: 0, t: 0, v: 0 });

  const apply = (dy: number, animate: boolean) => {
    const p = panel.current;
    if (!p) return;
    p.style.transition = animate ? EASE : 'none';
    p.style.transform = dy ? `translate3d(0,${dy}px,0)` : '';
    if (backdrop.current) {
      backdrop.current.style.transition = animate ? 'opacity 240ms ease-out' : 'none';
      backdrop.current.style.opacity = String(Math.max(0, 1 - dy / (p.offsetHeight || 400)));
    }
  };

  const grab = {
    style: { touchAction: 'none' as const },
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      s.current = { id: e.pointerId, y: e.clientY, dy: 0, t: e.timeStamp, v: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const c = s.current;
      if (e.pointerId !== c.id) return;
      const raw = e.clientY - c.y;
      const dy = raw < 0 ? raw * 0.15 : raw;
      c.v = (dy - c.dy) / Math.max(1, e.timeStamp - c.t);
      c.t = e.timeStamp;
      c.dy = dy;
      apply(dy, false);
    },
    onPointerUp: (e: PointerEvent) => {
      const c = s.current;
      if (e.pointerId !== c.id) return;
      c.id = -1;
      const h = panel.current?.offsetHeight ?? 400;
      if (c.dy > Math.min(140, h * 0.3) || c.v > 0.6) {
        apply(h, true);
        window.setTimeout(onClose, 200);
      } else apply(0, true);
    },
    onPointerCancel: (e: PointerEvent) => {
      if (e.pointerId !== s.current.id) return;
      s.current.id = -1;
      apply(0, true);
    },
  };

  return { panel, backdrop, grab };
}
