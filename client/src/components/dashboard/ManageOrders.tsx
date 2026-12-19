"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, Inbox, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getOperatorOrders, ORDER_STATUSES, PAYMENT_STATUSES, parseOperatorOrdersQuery,
  type OperatorOrdersResult,
} from "@/lib/operator-orders";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control";
type LoadState = { key: string; result: OperatorOrdersResult; error?: never } | { key: string; error: string; result?: never };

function OrdersSkeleton() {
  return <div role="status" aria-label="Loading orders" className="space-y-3">
    <span className="sr-only">Loading orders…</span>
    <div aria-hidden="true" className="h-36 rounded-2xl bg-muted motion-safe:animate-pulse" />
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

export function ManageOrders() {
  const { profile } = useDashboard();
  if (profile.role !== "operator") return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <h1>Manage Orders</h1><p role="alert">This page is available to operator accounts only.</p>
  </section>;
  return <OperatorOrders key={profile.email} />;
}

function OperatorOrders() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = search.toString();
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  const requestKey = JSON.stringify([queryString, retry]);
  const current = state?.key === requestKey ? state : null;
  const loading = !current;
  const status = ORDER_STATUSES.find((value) => value === search.get("status")) ?? "";
  const paymentStatus = PAYMENT_STATUSES.find((value) => value === search.get("paymentStatus")) ?? "";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const parsed = parseOperatorOrdersQuery(new URLSearchParams(queryString));
        if (!parsed.success) throw new Error("The order filters or page are invalid. Choose valid filters or reset them.");
        const token = await getAccessToken();
        const result = await getOperatorOrders(parsed.data, token, controller.signal);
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
        if (!controller.signal.aborted) setState({ key: requestKey, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the order service. Please retry."
          : reason instanceof Error && reason.message ? reason.message : "Unable to load orders. Please retry." });
      }
    }
    void load();
    return () => controller.abort();
  }, [queryString, requestKey, pathname, router]);

  function filter(field: "status" | "paymentStatus", value: string) {
    const params = new URLSearchParams(queryString);
    if (value) params.set(field, value);
    else params.delete(field);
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
  const filtersActive = Boolean(status || paymentStatus);
  return <section aria-labelledby="manage-orders-title" className="min-w-0 space-y-5">
    <div><h1 id="manage-orders-title">Manage Orders</h1><p className="mt-2 text-sm text-muted-foreground">Orders for your harvest batches. Order status follows harvest batch status changes.</p></div>
    <div className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />Filters</h2>
        {filtersActive && <span className="rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">Filters active</span>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="space-y-1.5">
          <label htmlFor="orders-status" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Order status</label>
          <select id="orders-status" value={status} onChange={(event) => filter("status", event.target.value)} className={controlClass}>
            <option value="">All order statuses</option>
            {ORDER_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="orders-payment-status" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment status</label>
          <select id="orders-payment-status" value={paymentStatus} onChange={(event) => filter("paymentStatus", event.target.value)} className={controlClass}>
            <option value="">All payment statuses</option>
            {PAYMENT_STATUSES.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" className="min-h-11 self-end" disabled={!filtersActive} onClick={resetFilters}>Reset filters</Button>
      </div>
    </div>
    {loading ? <OrdersSkeleton /> : current.error ? <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load orders</p><p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p></div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0 ? (filtersActive
        ? <EmptyState icon={Inbox} title="No orders match these filters" description="Adjust or reset the filters to see more orders."
            action={<Button type="button" variant="outline" className="min-h-11" onClick={resetFilters}>Reset filters</Button>} />
        : <EmptyState icon={Inbox} title="No orders yet" description="Orders placed on your open harvest batches will appear here." />)
       : <>
        <p className="text-sm text-muted-foreground">{number.format(result.meta.total)} orders · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <div className="table-panel">
          <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
            <caption className="sr-only">Orders for your harvest batches</caption>
            <thead className="bg-muted/40 text-muted-foreground"><tr>{["Order ID", "Buyer", "Batch title", "Crop", "Quantity", "Total amount", "Payment status", "Order status", "Order date"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((order) => <tr key={order._id} className="motion-safe:transition-colors hover:bg-secondary/50">
              <th scope="row" className="max-w-40 break-all px-4 py-3.5 font-mono text-xs font-medium">{order._id}</th>
              <td className="max-w-48 break-words px-4 py-3.5 font-medium">{order.buyerName}</td>
              <td className="max-w-64 break-words px-4 py-3.5">{order.batchTitle}</td>
              <td className="px-4 py-3.5">{order.cropName}</td>
              <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">{number.format(order.quantityKg)} kg</td>
              <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-primary tabular-nums">{money.format(order.totalAmount)}</td>
              <td className="px-4 py-3.5"><StatusBadge value={order.paymentStatus} /></td>
              <td className="px-4 py-3.5"><StatusBadge value={order.status} /></td>
              <td className="whitespace-nowrap px-4 py-3.5"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      <DashboardPagination page={result.meta.page} totalPages={result.meta.totalPages} disabled={loading} label="Orders" onChange={goToPage} />
    </>}
  </section>;
}
