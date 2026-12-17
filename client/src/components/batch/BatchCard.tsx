"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, MapPin } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { publicLinks } from "@/components/shared/navigation";
import { getBatchAvailability } from "@/lib/batch-availability";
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
  available: { label: "Available", className: "bg-secondary text-secondary-foreground" },
  sold_out: { label: "Sold Out", className: "bg-accent text-accent-foreground" },
  closed: { label: "Closed", className: "bg-muted text-muted-foreground" },
};

export function BatchImage({ src, cropName, sizes = "(min-width: 1280px) 384px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" }: { src: Batch["image"]; cropName: string; sizes?: string }) {
  const [hasError, setHasError] = useState(false);
  const localSrc = src && /^\/(?!\/)[^\\\s?#]+$/.test(src) ? src : null;
  let imageSrc = localSrc;
  if (src && !localSrc) {
    try {
      const url = new URL(src);
      if (
        url.protocol === "https:"
        && url.hostname === "placehold.co"
        && !url.port
        && !url.username
        && !url.password
        && url.pathname === "/600x400/png"
      ) {
        imageSrc = url.toString();
      }
    } catch {
      imageSrc = null;
    }
  }

  return (
    <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-muted">
      {imageSrc && !hasError ? (
        <Image
          src={imageSrc}
          alt={cropName}
          fill
          sizes={sizes}
          className="object-cover"
          onError={() => setHasError(true)}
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
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm hover:shadow-md motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-1"
    >
      <BatchImage key={image} src={image} cropName={cropName} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex h-6 min-w-0 items-center justify-between gap-2 text-xs font-medium">
          <span className="truncate text-primary" title={category}>{category}</span>
          <span className={`shrink-0 rounded-full px-2.5 py-1 ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <h3
          id={titleId}
          title={title}
          className="line-clamp-2 h-14 break-words text-xl leading-7 sm:text-xl"
        >
          {title}
        </h3>
        <div className="space-y-1 text-sm text-muted-foreground">
          <p className="h-5 truncate leading-5" title={farmName}>{farmName}</p>
          <p className="flex h-5 items-center gap-1.5 leading-5">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate" title={district}>{district}</span>
          </p>
        </div>
        <p className="flex h-8 items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-2xl font-semibold leading-8 text-primary">
            ৳{numberFormatter.format(pricePerKg)}
          </span>
          <span className="text-sm text-muted-foreground">per kg</span>
        </p>
        <dl className="space-y-2 text-sm">
          <div className="flex min-h-5 justify-between gap-3 leading-5">
            <dt className="text-muted-foreground">Harvest date</dt>
            <dd className="text-right font-medium">
              {hasValidDate ? (
                <time dateTime={date.toISOString()}>{dateFormatter.format(date)}</time>
              ) : "Date unavailable"}
            </dd>
          </div>
          <div className="flex min-h-5 justify-between gap-3 leading-5">
            <dt className="text-muted-foreground">Available stock</dt>
            <dd className="text-right font-medium">{numberFormatter.format(availableKg)} kg</dd>
          </div>
          <div className="flex min-h-5 justify-between gap-3 leading-5">
            <dt className="text-muted-foreground">Minimum order</dt>
            <dd className="text-right font-medium">{numberFormatter.format(minOrderKg)} kg</dd>
          </div>
        </dl>
        <Link
          href={detailsHref}
          aria-label={`View details for ${title}`}
          className={buttonVariants({ variant: "outline", className: "mt-auto min-h-11 w-full" })}
        >
          View Details
        </Link>
      </div>
    </article>
  );
}
