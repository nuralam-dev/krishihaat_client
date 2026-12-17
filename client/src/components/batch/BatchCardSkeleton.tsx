export function BatchCardSkeleton() {
  return (
    <div role="status" aria-label="Loading harvest batch" className="h-full min-w-0">
      <span className="sr-only">Loading harvest batch…</span>
      <div
        aria-hidden="true"
        className="flex h-full flex-col overflow-hidden rounded-3xl border border-primary/10 bg-card motion-safe:animate-pulse"
      >
        <div className="relative aspect-[4/3] shrink-0 bg-muted"><div className="absolute left-3 top-3 h-7 w-24 rounded-full bg-card/80" /></div>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="h-4 w-20 rounded bg-muted" />
          <div className="flex h-14 flex-col justify-center gap-2">
            <div className="h-5 w-4/5 rounded bg-muted" />
            <div className="h-5 w-3/5 rounded bg-muted" />
          </div>
          <div className="space-y-1">
            <div className="h-5 w-3/5 rounded bg-muted" />
            <div className="h-5 w-2/5 rounded bg-muted" />
          </div>
          <div className="h-9 w-1/2 rounded bg-muted" />
          <div className="grid min-h-14 grid-cols-[1.3fr_1fr_1fr] gap-2 border-t border-primary/10 pt-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="min-w-0">
                <div className="h-4 w-4/5 rounded bg-muted" />
                <div className="mt-1 h-4 w-full rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-auto h-11 w-full rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
