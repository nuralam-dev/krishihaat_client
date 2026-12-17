import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { BatchCard } from "@/components/batch/BatchCard";
import { BatchCardSkeleton } from "@/components/batch/BatchCardSkeleton";
import { getBatches } from "@/lib/batches";

export const metadata: Metadata = {
  title: "Harvest Batches",
  description: "Explore seasonal harvest batches from local farms on KrishiHaat.",
};

const gridClassName = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";

async function BatchResults() {
  await connection();

  let response;
  try {
    response = await getBatches();
  } catch {
    return (
      <p role="status" className="rounded-2xl bg-muted p-6 text-muted-foreground">
        We couldn’t load harvest batches right now. Please try again later.
      </p>
    );
  }

  const { data: batches, meta, fetchedAt: referenceTime } = response;

  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{meta.total.toLocaleString("en-BD")}</span>
        {meta.total === 1 ? " total result" : " total results"}
        {batches.length > 0 && ` · Showing ${batches.length.toLocaleString("en-BD")}`}
      </p>
      {batches.length === 0 ? (
        <p role="status" className="rounded-2xl bg-muted p-6 text-muted-foreground">
          No harvest batches are available yet. Check back soon for seasonal produce.
        </p>
      ) : (
        <div className={gridClassName}>
          {batches.map((batch) => (
            <BatchCard key={batch._id} {...batch} referenceTime={referenceTime} />
          ))}
        </div>
      )}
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

export default function HarvestBatchesPage() {
  return (
    <section aria-labelledby="harvest-batches-heading" className="py-4 sm:py-8">
      <div className="mb-8 max-w-2xl sm:mb-10">
        <h1 id="harvest-batches-heading">Harvest Batches</h1>
        <p className="mt-4 text-muted-foreground">
          Explore seasonal produce from local farms and find your next harvest.
        </p>
      </div>
      <Suspense fallback={<BatchResultsSkeleton />}>
        <BatchResults />
      </Suspense>
    </section>
  );
}
