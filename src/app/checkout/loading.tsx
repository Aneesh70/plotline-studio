export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12" role="status" aria-live="polite">
      <div className="mb-6 h-10 w-64 animate-pulse rounded bg-muted" />
      <div className="h-40 animate-pulse rounded-lg bg-muted" />
      <span className="sr-only">Loading...</span>
    </div>
  );
}
