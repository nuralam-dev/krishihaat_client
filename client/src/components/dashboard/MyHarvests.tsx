"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth-client";
import { harvestResponseMessage } from "@/lib/harvest-response";
import { deleteHarvest, harvestApiUrl, updateHarvestStatus } from "@/lib/harvest-api";
import { BatchImage } from "@/components/batch/BatchCard";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { getHarvestStatusTransitions } from "@/lib/harvest-status";
import type { BatchNextStatus } from "@/types/batch";
import { useDashboard } from "./DashboardGuard";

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
  return <div role="status" aria-label="Loading harvests" className="space-y-3"><span className="sr-only">Loading harvests…</span>{Array.from({ length: 5 }, (_, i) => <div key={`harvest-skeleton-${i}`} aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-muted" />)}</div>;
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
  const successNotice = feedback && <p role="status" className="rounded-lg bg-secondary p-3 text-secondary-foreground">{feedback}</p>;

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

  if (loading) return <section className="space-y-5"><h1>My harvests</h1>{successNotice}<Skeleton /></section>;
  if (error) return <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6"><h1>My harvests</h1>{successNotice}<p role="alert" className="text-destructive">{error}</p><Button type="button" onClick={() => setRetry((n) => n + 1)} className="min-h-11">Retry</Button></section>;
  if (!result) return null;
  const { data, meta } = result;

  return (
    <section aria-labelledby="my-harvests-title" className="space-y-5">
      <div><h1 id="my-harvests-title">My harvests</h1><p className="mt-2 text-muted-foreground">All harvest batches associated with your operator account.</p></div>
      {successNotice}
      {data.length === 0 ? (
        <div className="rounded-2xl border bg-card p-6 text-card-foreground"><p role="status">You don’t have any harvest batches yet.</p></div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{meta.total.toLocaleString("en-BD")} batches · Page {meta.page} of {Math.max(meta.totalPages, 1)}</p>
          <div className="overflow-x-auto rounded-2xl border bg-card text-card-foreground">
            <table className="w-full min-w-[850px] border-collapse text-left text-sm">
              <caption className="sr-only">Your harvest batches</caption>
              <thead className="bg-secondary text-secondary-foreground"><tr>{["Harvest", "Crop", "Harvest date", "Total / available", "Price per kg", "Status", "Actions"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">
                {data.map((batch) => {
                  const parsedDate = new Date(batch.harvestDate);
                  const validDate = Number.isFinite(parsedDate.getTime());
                  return <tr key={`batch-${batch._id}`}>
                    <th scope="row" className="px-4 py-3 font-medium"><div className="flex min-w-56 items-center gap-3"><div className="w-20 overflow-hidden rounded-lg"><BatchImage src={batch.image} cropName={batch.cropName} sizes="80px" /></div><span className="max-w-64">{batch.title}</span></div></th>
                    <td className="px-4 py-3">{batch.cropName}</td>
                    <td className="whitespace-nowrap px-4 py-3">{validDate ? <time dateTime={parsedDate.toISOString()}>{date.format(parsedDate)}</time> : "Date unavailable"}</td>
                    <td className="whitespace-nowrap px-4 py-3">{number.format(batch.totalKg)} / {number.format(batch.availableKg)} kg</td>
                    <td className="whitespace-nowrap px-4 py-3">{money.format(batch.pricePerKg)}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-muted px-3 py-1 font-medium">{batch.status}</span></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-2">
                      {profile.role === "operator" && profile.isVerified && batch.status === "open" && <Link href={`/dashboard/operator/edit-harvest/${encodeURIComponent(batch._id)}`} prefetch={false} aria-label={`Edit ${batch.title}`} className="inline-flex min-h-11 items-center rounded-lg border px-4 font-medium text-primary hover:bg-secondary">Edit</Link>}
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" className="min-h-11" disabled={meta.page <= 1 || loading || busy} onClick={() => goToPage(meta.page - 1)}>Previous</Button>
            <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Page {meta.page} of {Math.max(meta.totalPages, 1)}</span>
            <Button type="button" variant="outline" className="min-h-11" disabled={meta.page >= meta.totalPages || loading || busy} onClick={() => goToPage(meta.page + 1)}>Next</Button>
          </div>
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
      className="min-h-11 min-w-36 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60">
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
