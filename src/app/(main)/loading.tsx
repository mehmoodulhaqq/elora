export default function MainLoading() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="mx-auto w-full max-w-5xl space-y-5 p-3 sm:p-5 lg:p-8"
    >
      <span className="sr-only">Loading page…</span>
      <div className="h-7 w-40 animate-pulse rounded-lg bg-surface-muted" />
      <div className="h-4 w-64 max-w-full animate-pulse rounded bg-surface-muted" />
      <div className="app-surface min-h-64 animate-pulse rounded-2xl" />
    </div>
  );
}
