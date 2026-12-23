"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, CircleAlert, ShoppingBasket, Truck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { getAccessToken } from "@/lib/auth-client";
import { getBatchOrders, type BatchOrdersResult } from "@/lib/batch-orders";
import { getOwnedHarvest, updateHarvestStatus } from "@/lib/harvest-api";
import { getHarvestStatusTransitions } from "@/lib/harvest-status";
import { operatorOrdersQuerySchema } from "@/lib/operator-orders";
import type { BatchNextStatus, BatchStatus } from "@/types/batch";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const summaryCards = [
  { field: "totalOrders", label: "Total Orders" },
  { field: "totalKgSold", label: "Kg Sold" },
  { field: "availableKg", label: "Kg Remaining" },
  { field: "totalRevenue", label: "Revenue" },
] as const;

function Loading() {
  return <div role="status" aria-label="Loading batch orders" className="space-y-5">
    <span className="sr-only">Loading batch orders…</span>
    <div aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {summaryCards.map(({ field }) => <div key={field} className="h-28 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
    </div>
    <div aria-hidden="true" className="h-80 rounded-2xl bg-muted motion-safe:animate-pulse" />
  </div>;
}

export function BatchOrders({ batchId }: { batchId: string }) {
  const { profile } = useDashboard();
  // Bumped after a delivery status change so the order list re-fetches.
  const [refreshTick, setRefreshTick] = useState(0);
  return <section aria-labelledby="batch-orders-title" className="min-w-0 space-y-5">
    <Link href="/dashboard/operator/my-harvests" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })}>
      <ArrowLeft className="size-4" aria-hidden="true" />Back to My Harvests
    </Link>
    <header><h1 id="batch-orders-title">Batch orders</h1><p className="mt-2 break-all text-sm text-muted-foreground">Orders for batch {batchId}</p></header>
    {profile.role === "operator"
      ? <>
        <BatchDeliveryStatus batchId={batchId} onUpdated={() => setRefreshTick((value) => value + 1)} />
        <BatchOrderResults key={JSON.stringify([profile.id, batchId, refreshTick])} batchId={batchId} />
      </>
      : <p role="alert">This page is available to operator accounts only.</p>}
  </section>;
}

/**
 * Delivery status action for this harvest. The backend endpoint is
 * batch-scoped (PATCH /api/batches/:id/status) and updates only the paid and
 * confirmed orders of the operator's own batch; ownership and verification are
 * re-checked there, this guard only mirrors them for the UI.
 */
function BatchDeliveryStatus({ batchId, onUpdated }: { batchId: string; onUpdated: () => void }) {
  const { profile } = useDashboard();
  const canManage = profile.role === "operator" && profile.isVerified;
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([batchId, attempt]);
  const [state, setState] = useState<{ key: string; harvest?: { title: string; status: BatchStatus }; error?: string } | null>(null);
  const current = state?.key === requestKey ? state : null;
  const [nextStatus, setNextStatus] = useState<BatchNextStatus | null>(null);
  const [updating, setUpdating] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [success, setSuccess] = useState("");
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const harvest = await getOwnedHarvest(batchId, token, controller.signal);
        if (controller.signal.aborted) return;
        setState({ key: requestKey, harvest });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ key: requestKey, error: reason instanceof Error && reason.message ? reason.message : "Unable to load this harvest's delivery status." });
      }
    }
    void load();
    return () => controller.abort();
  }, [batchId, requestKey]);

  const harvest = current?.harvest;
  // Delivery transitions only; cancellation stays on My harvests.
  const transitions = harvest ? getHarvestStatusTransitions(harvest.status).filter((value) => value !== "cancelled") : [];
  const target = transitions[0];

  async function confirmChange() {
    if (!harvest || !target || lock.current) return;
    if (!getHarvestStatusTransitions(harvest.status).includes(target)) {
      setDialogError("This transition is not allowed. Close this dialog to refresh the delivery status.");
      return;
    }
    lock.current = true;
    setUpdating(true);
    setDialogError("");
    setSuccess("");
    try {
      const token = await getAccessToken();
      const message = await updateHarvestStatus(batchId, target, token);
      setSuccess(message);
      setNextStatus(null);
      setAttempt((value) => value + 1);
      onUpdated();
    } catch (reason) {
      setDialogError(reason instanceof Error && reason.message ? reason.message : "Unable to update the delivery status. Please retry.");
    } finally {
      lock.current = false;
      setUpdating(false);
    }
  }

  return <section aria-labelledby="delivery-status-title" className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="delivery-status-title" className="flex items-center gap-2 text-sm font-semibold"><Truck className="size-4 text-primary" aria-hidden="true" />Delivery status</h2>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">Buyer orders follow this harvest: mark it dispatched when the goods leave your farm and delivered once the buyer receives them. Only paid and confirmed orders are updated.</p>
      </div>
      {harvest
        ? <StatusBadge value={harvest.status} />
        : <span aria-hidden="true" className="block h-7 w-28 shrink-0 rounded-full bg-muted motion-safe:animate-pulse" />}
    </div>
    {current?.error
      ? <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p role="alert" className="min-w-0 break-words text-sm text-destructive">{current.error}</p>
        <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
      </div>
      : harvest && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        {canManage
          ? target
            ? <div className="flex flex-wrap items-center gap-3">
              <Button type="button" className="min-h-11" disabled={updating} onClick={() => { setDialogError(""); setNextStatus(target); }}>
                {target === "delivered" ? "Mark as delivered" : "Mark as dispatched"}
                <span className="sr-only"> for {harvest.title}</span>
              </Button>
              <p className="text-xs text-muted-foreground">Updates paid and confirmed orders for this harvest.</p>
            </div>
            : <p className="text-sm text-muted-foreground">This harvest is {harvest.status.replaceAll("_", " ")} — no further delivery updates are available.</p>
          : <p className="text-sm text-muted-foreground">Only verified operators can update delivery status.</p>}
      </div>}
    {success && <p role="status" className="mt-4 flex items-start gap-2.5 rounded-lg border border-primary/15 bg-secondary/70 p-3 text-sm font-medium text-secondary-foreground">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{success}
    </p>}
    {nextStatus && harvest && <ConfirmationDialog
      title={nextStatus === "delivered" ? "Mark as delivered?" : "Mark as dispatched?"}
      description={<>Change “{harvest.title}” from {harvest.status} to {nextStatus}? Paid and confirmed orders for this harvest move to {nextStatus}.</>}
      pending={updating} error={dialogError}
      confirmLabel={nextStatus === "delivered" ? "Confirm delivery" : "Confirm dispatch"}
      pendingLabel="Updating status…"
      onConfirm={() => void confirmChange()}
      onClose={() => {
        if (lock.current) return;
        setNextStatus(null);
        if (dialogError) {
          setDialogError("");
          setAttempt((value) => value + 1);
        }
      }}
    />}
  </section>;
}

function BatchOrderResults({ batchId }: { batchId: string }) {
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const queryString = search.toString();
  const parsedPage = operatorOrdersQuerySchema.shape.page.safeParse(search.get("page") ?? "1");
  const page = parsedPage.success ? parsedPage.data : 1;
  const validPage = parsedPage.success;
  const validId = /^[0-9a-f]{24}$/i.test(batchId);
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([batchId, page, attempt]);
  const [state, setState] = useState<{ key: string; result?: BatchOrdersResult; error?: string } | null>(null);
  const current = state?.key === requestKey ? state : null;

  useEffect(() => {
    if (!validPage || !validId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const result = await getBatchOrders(batchId, page, token, controller.signal);
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, result.meta.totalPages);
        if (page > lastPage) {
          const params = new URLSearchParams(queryString);
          params.set("page", String(lastPage));
          router.replace(`${pathname}?${params}`);
          return;
        }
        setState({ key: requestKey, result });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ key: requestKey, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the order service. Please retry."
          : reason instanceof Error && reason.message ? reason.message : "Unable to load batch orders. Please retry." });
      }
    }
    void load();
    return () => controller.abort();
  }, [batchId, page, validId, validPage, attempt, requestKey, queryString, pathname, router]);

  if (!validId) return <p role="alert" className="rounded-2xl border p-5">This batch ID is invalid. Return to My Harvests to choose a batch.</p>;
  if (!validPage) return <div role="alert" className="space-y-3 rounded-2xl border p-5">
    <p>Choose a positive whole page number.</p>
    <Link href={pathname} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>Go to first page</Link>
  </div>;
  if (!current) return <Loading />;
  if (current.error) return <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex min-w-0 gap-3">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
      <div className="min-w-0"><p className="font-medium">Unable to load batch orders</p><p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p></div>
    </div>
    <Button type="button" className="min-h-11 shrink-0" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
  </div>;
  if (!current.result) return null;
  const { data, meta, summary } = current.result;

  return <>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {summaryCards.map(({ field, label }) => <div key={field} className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground">
        <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
        <dd className="mt-3 break-words text-2xl font-semibold tabular-nums">{field === "totalRevenue" ? money.format(summary[field]) : `${number.format(summary[field])}${field === "totalOrders" ? "" : " kg"}`}</dd>
      </div>)}
    </dl>
    {data.length === 0
      ? <EmptyState icon={ShoppingBasket} title="No orders yet" description="Buyer orders for this batch will appear here." />
      : <>
        <p className="text-sm text-muted-foreground">{number.format(meta.total)} orders</p>
        <ul aria-label="Buyer orders" className="grid gap-3 sm:grid-cols-2 xl:hidden">
          {data.map((order) => <li key={order._id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-card-foreground">
            <div><h2 className="break-words text-base font-semibold">{order.buyerName}</h2><p className="mt-1 break-all text-sm">{order.buyerPhone}</p></div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2 min-w-0"><dt className="text-muted-foreground">Order ID</dt><dd className="mt-1 break-all font-mono text-xs">{order._id}</dd></div>
              <div className="col-span-2 min-w-0"><dt className="text-muted-foreground">Delivery address</dt><dd className="mt-1 whitespace-pre-wrap break-words">{order.deliveryAddress}<br />{order.deliveryDistrict}</dd></div>
              <div className="min-w-0"><dt className="text-muted-foreground">Quantity</dt><dd className="mt-1 break-words tabular-nums">{number.format(order.quantityKg)} kg</dd></div>
              <div className="min-w-0"><dt className="text-muted-foreground">Total amount</dt><dd className="mt-1 break-words font-semibold tabular-nums">{money.format(order.totalAmount)}</dd></div>
              <div><dt className="mb-1 text-muted-foreground">Order status</dt><dd><StatusBadge value={order.status} /></dd></div>
              <div><dt className="mb-1 text-muted-foreground">Payment status</dt><dd><StatusBadge value={order.paymentStatus} /></dd></div>
            </dl>
          </li>)}
        </ul>
        <div className="hidden overflow-hidden rounded-2xl border bg-card text-card-foreground xl:block">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">Buyer orders for this harvest batch</caption>
            <thead className="bg-muted/40 text-muted-foreground"><tr>{["Order ID", "Buyer / phone", "Delivery district / address", "Quantity", "Total amount", "Order status", "Payment status"].map((heading) => <th key={heading} scope="col" className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{data.map((order) => <tr key={order._id} className="motion-safe:transition-colors hover:bg-secondary/50">
              <th scope="row" className="break-all px-3 py-4 font-mono text-xs font-medium">{order._id}</th>
              <td className="break-words px-3 py-4"><p className="font-medium">{order.buyerName}</p><p className="mt-1 break-all text-xs text-muted-foreground">{order.buyerPhone}</p></td>
              <td className="break-words px-3 py-4"><p className="font-medium">{order.deliveryDistrict}</p><p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{order.deliveryAddress}</p></td>
              <td className="break-words px-3 py-4 tabular-nums">{number.format(order.quantityKg)} kg</td>
              <td className="break-words px-3 py-4 font-semibold tabular-nums">{money.format(order.totalAmount)}</td>
              <td className="px-3 py-4"><StatusBadge value={order.status} /></td>
              <td className="px-3 py-4"><StatusBadge value={order.paymentStatus} /></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    <DashboardPagination page={meta.page} totalPages={Math.max(1, meta.totalPages)} disabled={false} label="Batch orders" onChange={(target) => {
      const params = new URLSearchParams(queryString);
      params.set("page", String(target));
      router.push(`${pathname}?${params}`);
    }} />
  </>;
}
