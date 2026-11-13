import { useEffect, useRef, useState } from 'react';
import { pushBackHandler } from './backStack';
import { confirmSheet } from '@/components/common/Feedback';

const askDiscard = () => confirmSheet({ title: 'Discard changes?', message: 'You have unsaved changes that will be lost.', confirmLabel: 'Discard', cancelLabel: 'Keep editing', danger: true });

export function useIsDirty(snapshot: unknown) {
  const initial = useRef<string>(undefined as unknown as string);
  const now = JSON.stringify(snapshot);
  if (initial.current === undefined) initial.current = now;
  return now !== initial.current;
}

export function useDirtyGuard(dirty: boolean, onLeave: () => void) {
  const leave = useRef(onLeave);
  leave.current = onLeave;
  const [rearm, setRearm] = useState(0);

  useEffect(() => {
    if (!dirty) return;
    return pushBackHandler(() => {
      void askDiscard().then((ok) => (ok ? leave.current() : setRearm((n) => n + 1)));
    });
  }, [dirty, rearm]);

  return () => {
    if (!dirty) return leave.current();
    void askDiscard().then((ok) => ok && leave.current());
  };
}
