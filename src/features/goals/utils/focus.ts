import type { FocusEvent } from 'react';

export const centerOnFocus = (e: FocusEvent<HTMLElement>) => {
  const el = e.currentTarget;
  setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
};
