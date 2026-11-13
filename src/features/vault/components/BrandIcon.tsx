import { KeyRound } from 'lucide-react';
import type { SimpleIcon } from 'simple-icons';

interface BrandIconProps {
  icon?: SimpleIcon;
  size?: number;
}

export function BrandIcon({ icon, size = 48 }: BrandIconProps) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg"
      style={{ width: size, height: size, background: icon ? `#${icon.hex}1A` : 'color-mix(in srgb, var(--color-mod-vault) 15%, transparent)' }}
    >
      {icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} role="img" aria-label={icon.title}>
          <path d={icon.path} fill={`#${icon.hex}`} />
        </svg>
      ) : (
        <KeyRound size={size * 0.5} strokeWidth={2} className="text-accent-strong" />
      )}
    </span>
  );
}
