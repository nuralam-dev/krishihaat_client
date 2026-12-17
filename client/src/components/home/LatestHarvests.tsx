import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { BatchCard } from "@/components/batch/BatchCard";
import { BatchCardSkeleton } from "@/components/batch/BatchCardSkeleton";
import { publicLinks } from "@/components/shared/navigation";
import { buttonVariants } from "@/components/ui/button";
import { getLatestBatches } from "@/lib/batches";

const gridClassName = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6";

async function HarvestResults() {
  await connection();

  let response;
  try {
    response = await getLatestBatches();
  } catch {
    return (
      <p role="status" className="rounded-2xl bg-muted p-6 text-muted-foreground">
        We couldn’t load the latest harvests right now. Please try again later.
      </p>
    );
  }

  const { data: batches, fetchedAt: referenceTime } = response;

  if (batches.length === 0) {
    return (
      <p role="status" className="rounded-2xl bg-muted p-6 text-muted-foreground">
        No harvests are available yet. Check back soon for fresh seasonal produce.
      </p>
    );
  }

  return (
    <div className={gridClassName}>
      {batches.map((batch) => <BatchCard key={batch._id} {...batch} referenceTime={referenceTime} />)}
    </div>
  );
}

function HarvestSkeletons() {
  return (
    <div className={gridClassName}>
      {Array.from({ length: 6 }, (_, index) => <BatchCardSkeleton key={index} />)}
    </div>
  );
}

export function LatestHarvests() {
  return (
    <section aria-labelledby="latest-harvests-heading" className="bg-background py-10 sm:py-12 lg:py-14">
      <div className="mb-7 flex flex-col items-start gap-5 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2 id="latest-harvests-heading" className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">Latest Harvests</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Discover the latest harvest batches from local farms.
          </p>
        </div>
        <Link
          href={publicLinks[1].href}
          className={buttonVariants({ variant: "outline", className: "min-h-11 shrink-0 gap-2 rounded-full border-primary/25 bg-transparent px-5 text-primary hover:border-primary/50 hover:bg-secondary hover:text-primary motion-reduce:transition-none" })}
        >
          View All Harvests
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <Suspense fallback={<HarvestSkeletons />}>
        <HarvestResults />
      </Suspense>
    </section>
  );
}
