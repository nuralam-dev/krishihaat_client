export function BatchCardSkeleton() {
  return (
    <div role="status" aria-label="Loading harvest batch" className="h-full min-w-0">
      <span className="sr-only">Loading harvest batch…</span>
      <div
        aria-hidden="true"
        className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-sm motion-safe:animate-pulse"
      >
        <div className="aspect-[4/3] shrink-0 bg-muted" />
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="flex h-6 items-center justify-between gap-2">
            <div className="h-4 w-20 rounded bg-muted" />
            <div className="h-6 w-20 rounded-full bg-muted" />
          </div>
          <div className="flex h-14 flex-col justify-center gap-2">
            <div className="h-5 w-4/5 rounded bg-muted" />
            <div className="h-5 w-3/5 rounded bg-muted" />
          </div>
          <div className="space-y-1">
            <div className="h-5 w-3/5 rounded bg-muted" />
            <div className="h-5 w-2/5 rounded bg-muted" />
          </div>
          <div className="h-8 w-1/2 rounded bg-muted" />
          <div className="space-y-2">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex h-5 justify-between gap-3">
                <div className="h-5 w-2/5 rounded bg-muted" />
                <div className="h-5 w-1/3 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-auto h-11 w-full rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  );
}
