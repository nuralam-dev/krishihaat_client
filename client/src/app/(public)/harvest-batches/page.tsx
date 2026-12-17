import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { BatchCard } from "@/components/batch/BatchCard";
import { BatchCardSkeleton } from "@/components/batch/BatchCardSkeleton";
import { BatchFilters } from "@/components/batch/BatchFilters";
import { BatchPagination } from "@/components/batch/BatchPagination";
import { getBatches } from "@/lib/batches";
import { batchQuerySchema, serializeBatchQuery, type BatchQuery } from "@/lib/batch-query";

export const metadata: Metadata = {
  title: "Harvest Batches",
  description: "Explore seasonal harvest batches from local farms on KrishiHaat.",
};

const gridClassName = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";

async function BatchResults({ query }: { query: BatchQuery }) {
  await connection();

  let response;
  try {
    response = await getBatches(query);
  } catch {
    return (
      <p role="status" className="rounded-2xl border border-primary/10 bg-card p-5 text-sm text-muted-foreground">
        We couldn’t load harvest batches right now. Please try again later.
      </p>
    );
  }

  const { data: batches, meta, fetchedAt: referenceTime } = response;

  if (query.page > Math.max(1, meta.totalPages) || meta.page > Math.max(1, meta.totalPages)) {
    return <BatchPagination query={query} meta={meta} />;
  }

  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{meta.total.toLocaleString("en-BD")}</span>
        {meta.total === 1 ? " total result" : " total results"}
        {batches.length > 0 && ` · Showing ${batches.length.toLocaleString("en-BD")}`}
      </p>
      {batches.length === 0 ? (
        <p role="status" className="rounded-2xl border border-primary/10 bg-card p-5 text-sm text-muted-foreground">
          No harvest batches match your selection. Try changing or resetting the filters.
        </p>
      ) : (
        <div className={gridClassName}>
          {batches.map((batch) => (
            <BatchCard key={batch._id} {...batch} referenceTime={referenceTime} />
          ))}
        </div>
      )}
      <BatchPagination query={query} meta={meta} />
    </>
  );
}

function BatchResultsSkeleton() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Loading harvest batches…</p>
      <div className={gridClassName}>
        {Array.from({ length: 9 }, (_, index) => <BatchCardSkeleton key={index} />)}
      </div>
    </>
  );
}

async function BatchDiscovery({ searchParams }: Pick<PageProps<"/harvest-batches">, "searchParams">) {
  const parsed = batchQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : batchQuerySchema.parse({});

  return (
    <>
      <BatchFilters key={`filters-${serializeBatchQuery(query)}`} values={query} />
      {parsed.success ? (
        <Suspense key={`results-${serializeBatchQuery(query)}`} fallback={<BatchResultsSkeleton />}>
          <BatchResults query={query} />
        </Suspense>
      ) : (
        <p role="alert" className="rounded-2xl bg-muted p-6 text-foreground">
          Some URL filters are invalid. Use a search of up to 100 characters,
          choose one of the listed categories, districts and sort options, and
          use a positive whole page number. Apply the filters again or reset them.
        </p>
      )}
    </>
  );
}

export default function HarvestBatchesPage({ searchParams }: PageProps<"/harvest-batches">) {
  return (
    <section aria-labelledby="harvest-batches-heading" className="min-w-0 py-3 sm:py-6">
      <div className="mb-7 max-w-2xl">
        <h1 id="harvest-batches-heading">Harvest Batches</h1>
        <p className="mt-4 text-muted-foreground">
          Explore seasonal produce from local farms and find your next harvest.
        </p>
      </div>
      <Suspense fallback={<BatchResultsSkeleton />}>
        <BatchDiscovery searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
