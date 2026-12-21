"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CircleAlert, Inbox, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  ADMIN_BATCH_STATUSES, getAdminBatches, parseAdminBatchesQuery, type AdminBatchesResult,
} from "@/lib/admin-batches";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control";
type LoadState = { key: string; result: AdminBatchesResult; error?: never } | { key: string; error: string; result?: never };

function BatchesSkeleton() {
  return <div role="status" aria-label="Loading batches" className="space-y-3">
    <span className="sr-only">Loading batches…</span>
    <div aria-hidden="true" className="h-36 rounded-2xl bg-muted motion-safe:animate-pulse" />
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

export function AdminBatches() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>All Batches</h1><p role="alert" className="text-muted-foreground">The batch registry is available to admin accounts only.</p>
    </section>;
  }
  return <AdminBatchList key={profile.email} />;
}

function AdminBatchList() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = search.toString();
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  const requestKey = JSON.stringify([queryString, retry]);
  const current = state?.key === requestKey ? state : null;
  const loading = !current;
  const status = ADMIN_BATCH_STATUSES.find((value) => value === search.get("status")) ?? "";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const parsed = parseAdminBatchesQuery(new URLSearchParams(queryString));
        if (!parsed.success) throw new Error("The batch filters or page are invalid. Choose valid filters or reset them.");
        const token = await getAccessToken();
        const result = await getAdminBatches(parsed.data, token, controller.signal);
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, result.meta.totalPages);
        if (result.data.length === 0 && parsed.data.page > lastPage) {
          const params = new URLSearchParams(queryString);
          params.set("page", String(lastPage));
          router.replace(`${pathname}?${params}`);
          return;
        }
        setState({ key: requestKey, result });
      } catch (reason) {
        if (!controller.signal.aborted) {
          const message = reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
            ? "Unable to connect to the batch service. Please retry."
            : reason instanceof Error && reason.message ? reason.message : "Unable to load batches. Please retry.";
          setState({ key: requestKey, error: message });
          toast.error(message);
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [queryString, requestKey, pathname, router]);

  function filter(value: string) {
    const params = new URLSearchParams(queryString);
    if (value) params.set("status", value);
    else params.delete("status");
    params.set("page", "1");
    router.push(`${pathname}?${params}`);
  }
  function goToPage(page: number) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(page));
    router.push(`${pathname}?${params}`);
  }
  function resetFilters() {
    router.push(`${pathname}?page=1`);
  }

  const result = current?.result;
  const filtersActive = Boolean(status);

  return <section aria-labelledby="admin-batches-title" className="min-w-0 space-y-5">
    <div><h1 id="admin-batches-title">All Batches</h1><p className="mt-2 text-sm text-muted-foreground">Every harvest batch on the platform. Read-only: operators manage their own batches.</p></div>
    <div className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />Filters</h2>
        {filtersActive && <span className="rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">Filters active</span>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-1.5">
          <label htmlFor="admin-batch-status" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Batch status</label>
          <select id="admin-batch-status" value={status} onChange={(event) => filter(event.target.value)} className={controlClass}>
            <option value="">All batch statuses</option>
            {ADMIN_BATCH_STATUSES.map((value) => <option key={value} value={value}>{value.charAt(0).toUpperCase() + value.slice(1)}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" className="min-h-11 self-end" disabled={!filtersActive && !current?.error} onClick={resetFilters}>Reset filters</Button>
      </div>
    </div>
    {loading ? <BatchesSkeleton /> : current.error ? <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load batches</p><p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p></div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0 ? (filtersActive
        ? <EmptyState icon={Inbox} title="No batches match these filters" description="Adjust or reset the filters to see more batches."
            action={<Button type="button" variant="outline" className="min-h-11" onClick={resetFilters}>Reset filters</Button>} />
        : <EmptyState icon={Inbox} title="No batches yet" description="Harvest batches published by operators will appear here." />)
       : <>
        <p className="text-sm text-muted-foreground tabular-nums">{number.format(result.meta.total)} batches · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <ul role="list" aria-label="All harvest batches on the platform" className="grid gap-3 lg:hidden">
          {result.data.map((batch) => (
            <li key={batch._id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-card-foreground">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-foreground">{batch.title}</p>
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">{batch.cropName} · {batch.category} · {batch.district}</p>
                </div>
                <StatusBadge value={batch.status} />
              </div>
              <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                <div className="col-span-2 min-w-0">
                  <dt className="text-muted-foreground">Operator</dt>
                  <dd className="mt-1 break-words font-medium">{batch.operatorName}</dd>
                  <dd className="mt-0.5 break-all text-muted-foreground">{batch.operatorEmail}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Harvest date</dt>
                  <dd className="mt-1"><time dateTime={batch.harvestDate}>{date.format(new Date(batch.harvestDate))}</time></dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Sold / total</dt>
                  <dd className="mt-1 font-medium tabular-nums">{number.format(batch.soldKg)} / {number.format(batch.totalKg)} kg</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
        <div className="table-panel hidden lg:block">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <caption className="sr-only">All harvest batches on the platform</caption>
            <thead className="bg-muted/40 text-muted-foreground"><tr>{["Batch", "Operator", "Harvest date", "Sold / total", "Status"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((batch) => <tr key={batch._id} className="motion-safe:transition-colors hover:bg-secondary/50">
              <td className="max-w-64 px-4 py-3.5">
                <p className="break-words font-medium">{batch.title}</p>
                <p className="mt-1 break-words text-xs text-muted-foreground">{batch.cropName} · {batch.category} · {batch.district}</p>
              </td>
              <td className="max-w-56 px-4 py-3.5">
                <p className="break-words">{batch.operatorName}</p>
                <p className="mt-1 break-all text-xs text-muted-foreground">{batch.operatorEmail}</p>
              </td>
              <td className="whitespace-nowrap px-4 py-3.5"><time dateTime={batch.harvestDate}>{date.format(new Date(batch.harvestDate))}</time></td>
              <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">{number.format(batch.soldKg)} / {number.format(batch.totalKg)} kg</td>
              <td className="px-4 py-3.5"><StatusBadge value={batch.status} /></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      <DashboardPagination page={result.meta.page} totalPages={result.meta.totalPages} disabled={loading} label="Batches" onChange={goToPage} />
    </>}
  </section>;
}
