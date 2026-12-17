import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { BatchCard } from "@/components/batch/BatchCard";
import { BatchCardSkeleton } from "@/components/batch/BatchCardSkeleton";
import { publicLinks } from "@/components/shared/navigation";
import { buttonVariants } from "@/components/ui/button";
import { getLatestBatches } from "@/lib/batches";

const gridClassName = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";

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
    <section aria-labelledby="latest-harvests-heading" className="py-12 sm:py-16 lg:py-20">
      <div className="mb-8 flex flex-col items-start gap-6 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h2 id="latest-harvests-heading">Latest Harvests</h2>
          <p className="mt-4 text-muted-foreground">
            Discover the latest harvest batches from local farms.
          </p>
        </div>
        <Link
          href={publicLinks[1].href}
          className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" })}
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
