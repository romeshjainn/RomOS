export const errorBorder = (invalid: boolean) => (invalid ? 'border-danger' : 'border-ink/10');

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" data-field-error className="text-xs font-medium text-danger">
      {message}
    </p>
  );
}

export const scrollToFirstError = () => {
  requestAnimationFrame(() => {
    document.querySelector('[data-field-error]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
};
