export function Avatar({ name, photo, size, radius = 'rounded-full', background, className = '' }: {
  name: string;
  photo?: string;
  size: number;
  radius?: string;
  background?: string;
  className?: string;
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden font-display font-semibold ${radius} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background }}
    >
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : (name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}
