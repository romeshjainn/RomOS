export type StrengthLabel = 'Weak' | 'Fair' | 'Good' | 'Strong';

export interface Strength {
  label: StrengthLabel;
  level: 1 | 2 | 3 | 4;
  color: string;
}

export const passwordStrength = (password: string): Strength => {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^A-Za-z\d]/.test(password)) pool += 33;
  const unique = new Set(password).size;
  const effective = Math.min(password.length, unique * 2);
  const bits = pool ? effective * Math.log2(pool) : 0;
  if (bits < 40) return { label: 'Weak', level: 1, color: 'var(--color-danger)' };
  if (bits < 60) return { label: 'Fair', level: 2, color: 'var(--color-warn-text)' };
  if (bits < 80) return { label: 'Good', level: 3, color: 'var(--color-ok-text)' };
  return { label: 'Strong', level: 4, color: 'var(--color-ok-text)' };
};
