import Link from "next/link";
import { BANGLADESH_DISTRICTS, BATCH_CATEGORIES, BATCH_SORT_OPTIONS } from "@/constants/batch-filters";
import type { BatchQuery } from "@/lib/batch-query";

const controlClassName = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground";

export function BatchFilters({ values }: { values: BatchQuery }) {
  return (
    <form action="/harvest-batches" method="get" aria-label="Filter harvest batches" className="mb-8 rounded-2xl bg-secondary p-5 sm:p-6">
      <input type="hidden" name="page" value="1" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <label htmlFor="batch-search" className="text-sm font-medium">Search harvests</label>
          <input
            id="batch-search"
            name="search"
            type="search"
            defaultValue={values.search}
            maxLength={100}
            placeholder="Search by title or crop name"
            className={controlClassName}
          />
        </div>
        <div>
          <label htmlFor="batch-category" className="text-sm font-medium">Category</label>
          <select id="batch-category" name="category" defaultValue={values.category} className={controlClassName}>
            <option value="">All categories</option>
            {BATCH_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="batch-district" className="text-sm font-medium">District</label>
          <select id="batch-district" name="district" defaultValue={values.district} className={controlClassName}>
            <option value="">All districts</option>
            {BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="batch-sort" className="text-sm font-medium">Sort by</label>
          <select id="batch-sort" name="sort" defaultValue={values.sort} className={controlClassName}>
            <option value="">Default order</option>
            {BATCH_SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 motion-safe:transition-colors">
          Apply Filters
        </button>
        <Link href="/harvest-batches?page=1" prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-primary px-5 text-sm font-medium text-primary hover:bg-background motion-safe:transition-colors">
          Reset
        </Link>
      </div>
    </form>
  );
}
