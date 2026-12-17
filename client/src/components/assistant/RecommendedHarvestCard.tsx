"use client";

import { useId } from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { BatchImage } from "@/components/batch/BatchCard";
import { buttonVariants } from "@/components/ui/button";
import type { RecommendedHarvestBatch } from "@/lib/harvest-assistant";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export function RecommendedHarvestCard({ batch }: { batch: RecommendedHarvestBatch }) {
  const titleId = useId();
  return <article aria-labelledby={titleId} className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-primary/15 bg-card text-card-foreground hover:border-primary/30 motion-safe:transition-colors">
    {batch.image && <BatchImage key={batch.image} src={batch.image} cropName={batch.cropName} sizes="(min-width: 896px) 418px, (min-width: 640px) 45vw, 90vw" />}
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
      <div className="min-w-0">
        <p className="break-words text-xs font-medium text-muted-foreground">{batch.cropName}</p>
        <h3 id={titleId} className="mt-1 break-words text-base font-semibold leading-snug tracking-tight text-primary">{batch.title}</h3>
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{batch.district}</span></p>
      </div>
      <p className="flex flex-wrap items-baseline gap-x-1.5 text-primary"><span className="break-words text-xl font-semibold tracking-tight tabular-nums">{money.format(batch.pricePerKg)}</span><span className="text-xs text-muted-foreground">per kg</span></p>
      <dl className="grid min-w-0 grid-cols-2 gap-3 border-t border-primary/10 pt-3 text-xs">
        <div className="min-w-0"><dt className="text-muted-foreground">Available stock</dt><dd className="mt-1 break-words font-medium">{number.format(batch.availableKg)} kg</dd></div>
        <div className="min-w-0"><dt className="text-muted-foreground">Harvest date</dt><dd className="mt-1"><time dateTime={batch.harvestDate}>{date.format(new Date(batch.harvestDate))}</time></dd></div>
        {batch.minOrderKg !== undefined && <div className="col-span-2 min-w-0"><dt className="text-muted-foreground">Minimum order</dt><dd className="mt-1 break-words font-medium">{number.format(batch.minOrderKg)} kg</dd></div>}
      </dl>
      <Link href={`/harvest-batches/${encodeURIComponent(batch.batchId)}`} prefetch={false} aria-label={`View details for ${batch.title}`}
        className={buttonVariants({ variant: "outline", className: "mt-auto min-h-11 w-full gap-2 rounded-full text-xs motion-reduce:transition-none" })}>
        View Details<ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  </article>;
}
