"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, Pencil, Sprout } from "lucide-react";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth-client";
import { harvestResponseMessage } from "@/lib/harvest-response";
import { deleteHarvest, harvestApiUrl, updateHarvestStatus } from "@/lib/harvest-api";
import { BatchImage } from "@/components/batch/BatchCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { getHarvestStatusTransitions } from "@/lib/harvest-status";
import type { BatchNextStatus } from "@/types/batch";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const resultSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string(), title: z.string(), cropName: z.string(), image: z.string().nullable(),
    harvestDate: z.string(), totalKg: z.number(), availableKg: z.number(),
    pricePerKg: z.number(), status: z.string(),
  })),
  meta: z.object({ page: z.number().int().positive(), limit: z.number().int().positive(), total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }),
});
type Result = z.infer<typeof resultSchema>;
const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

function Skeleton() {
  return <div role="status" aria-label="Loading harvests" className="space-y-3"><span className="sr-only">Loading harvests…</span><div aria-hidden="true" className="h-11 w-56 max-w-full rounded-lg bg-muted motion-safe:animate-pulse" />{Array.from({ length: 5 }, (_, i) => <div key={`harvest-skeleton-${i}`} aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-muted" />)}</div>;
}

export function MyHarvests() {
  const { profile } = useDashboard();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = search.toString();
  const mutation = search.get("updated") || search.get("created");
  const successMessage = mutation ? search.get("message") : null;
  const rawPage = search.get("page") ?? "1";
  const page = /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger(Number(rawPage)) ? Number(rawPage) : 1;
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<Result["data"][number] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [statusChange, setStatusChange] = useState<{ batch: Result["data"][number]; nextStatus: BatchNextStatus } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const mutationLock = useRef(false);
  const busy = deleting || updatingStatus;
  const canManageHarvests = profile.role === "operator" && profile.isVerified;
  const feedback = actionSuccess || successMessage;
  const successNotice = feedback && <p role="status" className="flex items-start gap-2.5 rounded-2xl border border-primary/15 bg-secondary/70 p-3.5 text-sm font-medium text-secondary-foreground">
    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{feedback}
  </p>;

  useEffect(() => {
    const controller = new AbortController();
    let recoveringPage = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getAccessToken();
        if (controller.signal.aborted) return;
        const response = await fetch(harvestApiUrl(`/api/batches/my-batches?page=${page}&limit=9`), { headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store", redirect: "error", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(harvestResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again." : response.status === 403 ? "This list is available to operator accounts only." : "Unable to load your harvests. Please try again."));
        const parsed = resultSchema.safeParse(body);
        if (!parsed.success) throw new Error("The harvest service returned an invalid response.");
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, parsed.data.meta.totalPages);
        if (parsed.data.data.length === 0 && page > lastPage) {
          const params = new URLSearchParams(queryString);
          params.set("page", String(lastPage));
          recoveringPage = true;
          router.replace(`${pathname}?${params}`);
          return;
        }
        if (!controller.signal.aborted) setResult(parsed.data);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error && reason.message ? reason.message : "Unable to connect to the harvest service.");
      } finally {
        if (!controller.signal.aborted && !recoveringPage) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [page, retry, mutation, queryString, pathname, router]);

  async function confirmDelete() {
    if (!selected || !canManageHarvests || mutationLock.current) return;
    mutationLock.current = true;
    setDeleting(true);
    setDeleteError("");
    setActionSuccess("");
    try {
      const token = await getAccessToken();
      const message = await deleteHarvest(selected._id, token);
      setActionSuccess(message);
      setSelected(null);
      // Keep the existing rows until the server confirms deletion, then fetch
      // the current page again. The read handles a now-empty final page.
      setLoading(true);
      setRetry((value) => value + 1);
      router.refresh();
    } catch (reason) {
      setDeleteError(reason instanceof Error && reason.message ? reason.message : "Unable to confirm deletion. Refresh My harvests before trying again.");
    } finally {
      mutationLock.current = false;
      setDeleting(false);
    }
  }

  async function confirmStatusChange() {
    if (!statusChange || !canManageHarvests || mutationLock.current) return;
    const { batch, nextStatus } = statusChange;
    if (!getHarvestStatusTransitions(batch.status).includes(nextStatus)) {
      setStatusError("This transition is not allowed. Close this dialog to refresh My harvests.");
      return;
    }
    mutationLock.current = true;
    setUpdatingStatus(true);
    setStatusError("");
    setActionSuccess("");
    try {
      const token = await getAccessToken();
      const message = await updateHarvestStatus(batch._id, nextStatus, token);
      setActionSuccess(message);
      setStatusChange(null);
      setLoading(true);
      setRetry((value) => value + 1);
      router.refresh();
    } catch (reason) {
      setStatusError(reason instanceof Error && reason.message ? reason.message : "Unable to confirm the status change. Refresh My harvests before trying again.");
    } finally {
      mutationLock.current = false;
      setUpdatingStatus(false);
    }
  }

  const goToPage = useCallback((target: number) => {
    const params = new URLSearchParams(search.toString());
    params.set("page", String(target));
    router.push(`${pathname}?${params.toString()}`);
  }, [search, pathname, router]);

  if (loading) return <section className="min-w-0 space-y-5"><div><h1>My harvests</h1><p className="mt-2 text-sm text-muted-foreground">All harvest batches associated with your operator account.</p></div>{successNotice}<Skeleton /></section>;
  if (error) return <section role="alert" className="min-w-0 space-y-5"><div><h1>My harvests</h1><p className="mt-2 text-sm text-muted-foreground">All harvest batches associated with your operator account.</p></div>{successNotice}
    <div className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load your harvests</p><p className="mt-1 break-words text-sm text-muted-foreground">{error}</p></div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setRetry((n) => n + 1)}>Retry</Button>
    </div>
  </section>;
  if (!result) return null;
  const { data, meta } = result;

  return (
    <section aria-labelledby="my-harvests-title" className="min-w-0 space-y-5">
      <div><h1 id="my-harvests-title">My harvests</h1><p className="mt-2 text-sm text-muted-foreground">All harvest batches associated with your operator account.</p></div>
      {successNotice}
      {data.length === 0 ? (
        <EmptyState icon={Sprout} title="No harvest batches yet" description="Publish a harvest so buyers can discover and order from it."
          action={canManageHarvests
            ? <Link href="/dashboard/operator/add-harvest" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>Add harvest</Link>
            : <p className="text-sm text-muted-foreground">Only verified operators can add harvests.</p>} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{meta.total.toLocaleString("en-BD")} batches · Page {meta.page} of {Math.max(meta.totalPages, 1)}</p>
          <div className="table-panel">
            <table className="w-full min-w-[850px] border-collapse text-left text-sm">
              <caption className="sr-only">Your harvest batches</caption>
              <thead className="bg-muted/40 text-muted-foreground"><tr>{["Harvest", "Crop", "Harvest date", "Total / available", "Price per kg", "Status", "Actions"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">
                {data.map((batch) => {
                  const parsedDate = new Date(batch.harvestDate);
                  const validDate = Number.isFinite(parsedDate.getTime());
                  return <tr key={`batch-${batch._id}`} className="motion-safe:transition-colors hover:bg-secondary/50">
                    <th scope="row" className="px-4 py-3 font-medium"><div className="flex min-w-56 items-center gap-3"><div className="w-20 shrink-0 overflow-hidden rounded-lg"><BatchImage src={batch.image} cropName={batch.cropName} sizes="80px" /></div><span className="max-w-64">{batch.title}</span></div></th>
                    <td className="px-4 py-3">{batch.cropName}</td>
                    <td className="whitespace-nowrap px-4 py-3">{validDate ? <time dateTime={parsedDate.toISOString()}>{date.format(parsedDate)}</time> : "Date unavailable"}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{number.format(batch.totalKg)} / {number.format(batch.availableKg)} kg</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{money.format(batch.pricePerKg)}</td>
                    <td className="px-4 py-3"><StatusBadge value={batch.status} /></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-2">
                      <Link href={`/dashboard/operator/my-harvests/${encodeURIComponent(batch._id)}/orders`} prefetch={false} aria-label={`View orders for ${batch.title}`} className={buttonVariants({ variant: "outline", className: "min-h-11 px-3" })}>View Orders</Link>
                      {canManageHarvests && batch.status === "open" && <Link href={`/dashboard/operator/edit-harvest/${encodeURIComponent(batch._id)}`} prefetch={false} aria-label={`Edit ${batch.title}`} className={buttonVariants({ variant: "outline", className: "min-h-11 gap-1.5 px-3" })}><Pencil className="size-4" aria-hidden="true" />Edit</Link>}
                      {canManageHarvests && <HarvestStatusAction key={`${batch._id}-${batch.status}`} batch={batch} pending={busy} onChange={(nextStatus) => {
                        if (mutationLock.current) return;
                        setStatusError("");
                        setStatusChange({ batch, nextStatus });
                      }} />}
                      {canManageHarvests && <Button type="button" variant="destructive" className="min-h-11" disabled={busy} aria-label={`Delete ${batch.title}`} onClick={() => { setDeleteError(""); setSelected(batch); }}>Delete</Button>}
                    </div></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          <DashboardPagination page={meta.page} totalPages={Math.max(meta.totalPages, 1)} disabled={loading || busy} label="Harvests" onChange={goToPage} />
        </>
      )}
      {statusChange && <ConfirmationDialog
        title={statusChange.nextStatus === "cancelled" ? "Cancel harvest?" : "Change harvest status?"}
        description={<>Change “{statusChange.batch.title}” from {statusChange.batch.status} to {statusChange.nextStatus}?
          {statusChange.nextStatus === "cancelled" && <> Cancellation is final. Associated orders may be cancelled and payments may be flagged for refund by the server.</>}
        </>}
        pending={updatingStatus} error={statusError} destructive={statusChange.nextStatus === "cancelled"}
        confirmLabel={statusChange.nextStatus === "cancelled" ? "Confirm cancellation" : "Confirm status change"}
        pendingLabel="Updating status…"
        onConfirm={() => void confirmStatusChange()}
        onClose={() => {
          if (mutationLock.current) return;
          setStatusChange(null);
          if (statusError) {
            setLoading(true);
            setRetry((value) => value + 1);
          }
        }}
      />}
      {selected && <ConfirmationDialog
        title="Delete harvest?"
        description={<>Delete “{selected.title}”? This cannot be undone. Harvests with protected orders cannot be deleted.</>}
        pending={deleting} error={deleteError} destructive
        confirmLabel="Delete harvest" pendingLabel="Deleting…"
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          if (mutationLock.current) return;
          setSelected(null);
          if (deleteError) {
            setLoading(true);
            setRetry((value) => value + 1);
          }
        }}
      />}
    </section>
  );
}

function HarvestStatusAction({ batch, pending, onChange }: {
  batch: Result["data"][number]; pending: boolean; onChange: (status: BatchNextStatus) => void;
}) {
  const id = useId();
  const [nextStatus, setNextStatus] = useState("");
  const transitions = getHarvestStatusTransitions(batch.status);
  const terminal = transitions.length === 0;
  return <div className="flex items-center gap-2">
    <label htmlFor={id} className="sr-only">Next status for {batch.title}</label>
    <select id={id} value={nextStatus} disabled={pending || terminal}
      onChange={(event) => setNextStatus(event.target.value)}
      className="form-control min-h-11 w-36 text-sm">
      <option value="">{terminal ? "No transitions" : "Choose status"}</option>
      {transitions.map((status) => <option key={status} value={status}>{status}</option>)}
    </select>
    <Button type="button" variant="outline" className="min-h-11" disabled={pending || terminal || !nextStatus}
      aria-label={`Change status of ${batch.title}`} onClick={() => {
        const allowed = transitions.find((status) => status === nextStatus);
        if (allowed) onChange(allowed);
      }}>Change Status</Button>
  </div>;
}
