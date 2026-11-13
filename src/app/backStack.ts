import { useEffect, useRef } from 'react';

type Handler = () => void;
const stack: Handler[] = [];

export function pushBackHandler(fn: Handler) {
  stack.push(fn);
  return () => {
    const i = stack.lastIndexOf(fn);
    if (i >= 0) stack.splice(i, 1);
  };
}

export function runBackHandler() {
  const fn = stack.pop();
  if (!fn) return false;
  fn();
  return true;
}

export function useBackHandler(active: boolean, onBack: Handler) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!active) return;
    return pushBackHandler(() => ref.current());
  }, [active]);
}
