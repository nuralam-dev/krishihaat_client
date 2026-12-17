"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ImageOff, MapPin } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { publicLinks } from "@/components/shared/navigation";
import { getBatchAvailability } from "@/lib/batch-availability";
import { harvestImageUrl } from "@/lib/harvest-image";
import type { Batch, BatchAvailability } from "@/types/batch";

export type BatchCardProps = Batch & { referenceTime: number };

const numberFormatter = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

const statusStyles: Record<BatchAvailability, { label: string; className: string }> = {
  available: { label: "Available", className: "bg-card/95 text-primary" },
  sold_out: { label: "Sold Out", className: "bg-accent/95 text-accent-foreground" },
  closed: { label: "Closed", className: "bg-background/95 text-muted-foreground" },
};

export function BatchImage({ src, cropName, sizes = "(min-width: 1280px) 384px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" }: { src: Batch["image"]; cropName: string; sizes?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const localSrc = src && /^\/(?!\/)[^\\\s?#]+$/.test(src) ? src : null;
  const imageSrc = localSrc || (src ? harvestImageUrl(src) : null);

  return (
    <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-muted">
      {imageSrc && imageSrc !== failedSrc ? (
        <Image
          src={imageSrc}
          alt={cropName}
          fill
          unoptimized
          loading="lazy"
          sizes={sizes}
          className="object-cover"
          onError={() => setFailedSrc(imageSrc)}
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-muted-foreground">
          <ImageOff className="size-8" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-sm">Image unavailable</span>
        </div>
      )}
    </div>
  );
}

export function BatchCard({
  _id,
  title,
  cropName,
  category,
  image,
  district,
  harvestDate,
  pricePerKg,
  availableKg,
  minOrderKg,
  status,
  farmName,
  referenceTime,
}: BatchCardProps) {
  const titleId = useId();
  const displayStatus = getBatchAvailability({ status, availableKg, harvestDate }, referenceTime);
  const badge = statusStyles[displayStatus];
  const date = new Date(harvestDate);
  const hasValidDate = !Number.isNaN(date.getTime());
  const detailsHref = `${publicLinks[1].href}/${encodeURIComponent(_id)}`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border border-primary/10 bg-card text-card-foreground hover:border-primary/25 hover:shadow-sm motion-safe:transition-[border-color,box-shadow,transform] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
    >
      <div className="relative">
        <BatchImage key={image} src={image} cropName={cropName} />
        <span className={`pointer-events-none absolute left-3 top-3 inline-flex min-h-7 items-center rounded-full border border-card/60 px-3 py-1 text-xs font-semibold ${badge.className}`}>
            {badge.label}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="h-4 truncate text-[11px] font-semibold uppercase leading-4 tracking-[0.1em] text-primary" title={category}>{category}</p>
        <h3
          id={titleId}
          title={title}
          className="line-clamp-2 h-14 break-words text-xl font-semibold leading-7 tracking-tight text-primary sm:text-xl"
        >
          {title}
        </h3>
        <div className="space-y-1 text-sm text-muted-foreground">
          <p className="h-5 truncate font-medium leading-5 text-foreground" title={farmName}>{farmName}</p>
          <p className="flex h-5 items-center gap-1.5 leading-5">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate" title={district}>{district}</span>
          </p>
        </div>
        <p className="flex h-9 items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-[1.75rem] font-semibold leading-9 tracking-tight text-primary">
            ৳{numberFormatter.format(pricePerKg)}
          </span>
          <span className="text-sm text-muted-foreground">per kg</span>
        </p>
        <dl className="grid min-h-14 grid-cols-[1.3fr_1fr_1fr] gap-2 border-t border-primary/10 pt-3 text-xs leading-4">
          <div className="min-w-0">
            <dt className="text-muted-foreground">Harvest date</dt>
            <dd className="mt-1 break-words font-medium">
              {hasValidDate ? (
                <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time>
              ) : "Date unavailable"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Stock</dt>
            <dd className="mt-1 break-words font-medium">{numberFormatter.format(availableKg)} kg</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Min. order</dt>
            <dd className="mt-1 break-words font-medium">{numberFormatter.format(minOrderKg)} kg</dd>
          </div>
        </dl>
        <Link
          href={detailsHref}
          aria-label={`View details for ${title}`}
          className={buttonVariants({ variant: "outline", className: "group mt-auto min-h-11 w-full gap-2 rounded-full border-primary/20 bg-card text-primary hover:border-primary hover:bg-primary hover:text-primary-foreground motion-reduce:transition-none" })}
        >
          View Details
          <ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
