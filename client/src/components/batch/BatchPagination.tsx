import Link from "next/link";
import { serializeBatchQuery, type BatchQuery } from "@/lib/batch-query";

type BatchPaginationProps = {
  query: BatchQuery;
  meta: { page: number; total: number; totalPages: number };
};

const linkClassName = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-primary/20 bg-card px-3 text-primary text-sm font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function BatchPagination({ query, meta }: BatchPaginationProps) {
  const { page, total, totalPages } = meta;
  const hrefFor = (targetPage: number) => `/harvest-batches?${serializeBatchQuery({ ...query, page: targetPage })}`;

  if (query.page > Math.max(1, totalPages) || page > Math.max(1, totalPages)) {
    return (
      <p role="status" className="rounded-2xl border border-primary/10 bg-card p-5 text-sm text-muted-foreground">
        This page is outside the available results. {total === 0 && "No harvest batches match your selection. "}
        <Link href={hrefFor(1)} prefetch={false} className="font-medium text-primary underline underline-offset-4">
          Return to the first page
        </Link>
      </p>
    );
  }

  if (totalPages <= 1) return null;

  const pages = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((number) => number >= 1 && number <= totalPages)
    .sort((a, b) => a - b);

  return (
    <nav aria-label="Harvest batch pagination" className="mt-8 flex flex-col items-center gap-3">
      <p className="text-sm text-muted-foreground">Page {page} of {totalPages} · {total.toLocaleString("en-BD")} results</p>
      <ul className="flex flex-wrap items-center justify-center gap-2">
        <li>
          {page === 1 ? (
            <span aria-disabled="true" className={`${linkClassName} text-muted-foreground opacity-60`}>Previous</span>
          ) : (
            <Link href={hrefFor(page - 1)} prefetch={false} rel="prev" className={linkClassName}>Previous</Link>
          )}
        </li>
        {pages.map((number, index) => (
          <li key={`page-${number}`} className="flex items-center gap-2">
            {index > 0 && number - pages[index - 1] > 1 && <span aria-hidden="true">…</span>}
            <Link
              href={hrefFor(number)}
              prefetch={false}
              aria-label={`Page ${number}`}
              aria-current={number === page ? "page" : undefined}
              className={`${linkClassName} ${number === page ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : ""}`}
            >
              {number}
            </Link>
          </li>
        ))}
        <li>
          {page === totalPages ? (
            <span aria-disabled="true" className={`${linkClassName} text-muted-foreground opacity-60`}>Next</span>
          ) : (
            <Link href={hrefFor(page + 1)} prefetch={false} rel="next" className={linkClassName}>Next</Link>
          )}
        </li>
      </ul>
    </nav>
  );
}
