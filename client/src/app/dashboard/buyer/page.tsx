import Link from "next/link";

export default function BuyerOverviewPage() {
  return (
    <section aria-labelledby="buyer-overview" className="space-y-4 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
      <h1 id="buyer-overview">Buyer overview</h1>
      <p className="text-muted-foreground">Welcome to your buyer workspace.</p>
      <Link href="/harvest-batches" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Explore harvest batches</Link>
    </section>
  );
}
