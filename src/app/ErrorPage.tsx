export default function ErrorPage() {
  return (
    <div role="alert" className="mx-auto flex h-dvh max-w-[430px] flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-ink">
      <h1 className="text-title font-semibold">Something went wrong</h1>
      <p className="text-base text-ink/70">The page couldn't load. Your data is safe.</p>
      <div className="flex w-full gap-3">
        <button onClick={() => window.location.reload()} className="h-12 flex-1 rounded-full bg-ink font-medium text-white">
          Retry
        </button>
        <button
          onClick={() => {
            window.location.hash = '#/';
            window.location.reload();
          }}
          className="h-12 flex-1 rounded-full border border-ink/10 bg-white font-medium"
        >
          Home
        </button>
      </div>
    </div>
  );
}
