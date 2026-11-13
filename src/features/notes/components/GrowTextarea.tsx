import type { ComponentProps, RefObject } from 'react';
import { useLayoutEffect, useRef } from 'react';

const MIRROR_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'textIndent', 'whiteSpace', 'wordBreak', 'overflowWrap', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderLeftWidth', 'borderRightWidth', 'boxSizing'] as const;

function scrollParentOf(el: HTMLElement): HTMLElement | null {
  let p = el.parentElement;
  while (p) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll') return p;
    p = p.parentElement;
  }
  return null;
}

function caretOffset(el: HTMLTextAreaElement) {
  const cs = getComputedStyle(el);
  const mirror = document.createElement('div');
  for (const k of MIRROR_PROPS) mirror.style[k] = cs[k];
  mirror.style.position = 'absolute';
  mirror.style.visibility = 'hidden';
  mirror.style.top = '0';
  mirror.style.left = '-9999px';
  mirror.style.width = `${el.clientWidth}px`;
  if (mirror.style.whiteSpace !== 'pre') mirror.style.whiteSpace = 'pre-wrap';
  mirror.textContent = el.value.slice(0, el.selectionEnd);
  const mark = document.createElement('span');
  mark.textContent = '\u200b';
  mirror.appendChild(mark);
  document.body.appendChild(mirror);
  const top = mark.offsetTop;
  const lh = parseFloat(cs.lineHeight) || mark.offsetHeight || 20;
  document.body.removeChild(mirror);
  return { top, lh };
}

export function keepCaretVisible(el: HTMLTextAreaElement, bottomInset = 150) {
  const parent = scrollParentOf(el);
  if (!parent) return;
  const { top, lh } = caretOffset(el);
  const rect = el.getBoundingClientRect();
  const pr = parent.getBoundingClientRect();
  const vv = window.visualViewport;
  const visBottom = Math.min(pr.bottom, vv ? vv.offsetTop + vv.height : pr.bottom) - bottomInset;
  const visTop = pr.top + 72;
  const y = rect.top + top;
  if (y + lh > visBottom) parent.scrollBy({ top: y + lh - visBottom });
  else if (y < visTop) parent.scrollBy({ top: y - visTop });
}

export function GrowTextarea({ areaRef, onChange, onSelect, value, ...rest }: ComponentProps<'textarea'> & { areaRef?: RefObject<HTMLTextAreaElement | null> }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      {...rest}
      ref={(node) => {
        ref.current = node;
        if (areaRef) areaRef.current = node;
      }}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        const t = e.currentTarget;
        requestAnimationFrame(() => keepCaretVisible(t));
      }}
      onSelect={(e) => {
        onSelect?.(e);
        keepCaretVisible(e.currentTarget);
      }}
    />
  );
}
