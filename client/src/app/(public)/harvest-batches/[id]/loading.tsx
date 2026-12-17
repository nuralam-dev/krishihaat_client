export default function BatchDetailsLoading() {
  return (
    <section role="status" aria-label="Loading harvest details" className="min-w-0 space-y-5 py-3 sm:py-6">
      <span className="sr-only">Loading harvest details…</span>
      <div aria-hidden="true" className="h-11 w-48 rounded-lg bg-muted motion-safe:animate-pulse" />
      <div aria-hidden="true" className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] motion-safe:animate-pulse">
        <div className="overflow-hidden rounded-3xl border border-primary/10 bg-card">
          <div className="aspect-[4/3] bg-muted" />
          <div className="space-y-6 p-5 sm:p-6">
            <div className="h-10 w-3/4 rounded bg-muted" />
            <div className="h-20 rounded bg-muted" />
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 10 }, (_, index) => <div key={`fact-${index}`} className="h-12 rounded bg-muted" />)}
            </div>
          </div>
        </div>
        <div className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
          <div className="h-8 w-2/3 rounded bg-muted" />
          {Array.from({ length: 4 }, (_, index) => <div key={`field-${index}`} className="h-20 rounded bg-muted" />)}
          <div className="h-28 rounded bg-muted" />
          <div className="h-11 rounded bg-muted" />
        </div>
      </div>
    </section>
  );
}
