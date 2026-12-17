"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getOperatorOrders, ORDER_STATUSES, PAYMENT_STATUSES, parseOperatorOrdersQuery,
  type OperatorOrdersResult, type OrderStatus, type PaymentStatus,
} from "@/lib/operator-orders";
import { useDashboard } from "./DashboardGuard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "mt-2 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground";
const badgeStyles: Record<OrderStatus | PaymentStatus, string> = {
  pending: "bg-muted text-muted-foreground", confirmed: "bg-secondary text-secondary-foreground",
  dispatched: "bg-secondary text-secondary-foreground", delivered: "bg-primary/10 text-primary",
  failed: "bg-destructive/10 text-destructive", cancelled: "bg-destructive/10 text-destructive",
  unpaid: "bg-muted text-muted-foreground", paid: "bg-primary/10 text-primary",
  refund_pending: "bg-accent text-accent-foreground",
};
type LoadState = { key: string; result: OperatorOrdersResult; error?: never } | { key: string; error: string; result?: never };

function OrdersSkeleton() {
  return <div role="status" aria-label="Loading orders" className="space-y-3">
    <span className="sr-only">Loading orders…</span>
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

function StatusBadge({ value }: { value: OrderStatus | PaymentStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium capitalize ${badgeStyles[value]}`}>{value.replaceAll("_", " ")}</span>;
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
  return <section aria-labelledby="manage-orders-title" className="space-y-5">
    <div><h1 id="manage-orders-title">Manage Orders</h1><p className="mt-2 text-muted-foreground">Orders for your harvest batches. Order status follows harvest batch status changes.</p></div>
    <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
      <div><label htmlFor="orders-status" className="text-sm font-medium">Order status</label>
        <select id="orders-status" value={status} onChange={(event) => filter("status", event.target.value)} className={controlClass}>
          <option value="">All order statuses</option>
          {ORDER_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <div><label htmlFor="orders-payment-status" className="text-sm font-medium">Payment status</label>
        <select id="orders-payment-status" value={paymentStatus} onChange={(event) => filter("paymentStatus", event.target.value)} className={controlClass}>
          <option value="">All payment statuses</option>
          {PAYMENT_STATUSES.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
        </select>
      </div>
      <Button type="button" variant="outline" className="min-h-11 self-end" onClick={resetFilters}>Reset filters</Button>
    </div>
    {loading ? <OrdersSkeleton /> : current.error ? <div className="space-y-3 rounded-2xl border bg-card p-5">
      <p role="alert" className="text-destructive">{current.error}</p>
      <Button type="button" className="min-h-11" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0 ? <p role="status" className="rounded-2xl border bg-card p-6">{status || paymentStatus ? "No orders match these filters." : "You don’t have any orders yet."}</p> : <>
        <p className="text-sm text-muted-foreground">{number.format(result.meta.total)} orders · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <div className="overflow-x-auto rounded-2xl border bg-card text-card-foreground">
          <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
            <caption className="sr-only">Orders for your harvest batches</caption>
            <thead className="bg-secondary text-secondary-foreground"><tr>{["Order ID", "Buyer", "Batch title", "Crop", "Quantity", "Total amount", "Payment status", "Order status", "Order date"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((order) => <tr key={order._id}>
              <th scope="row" className="px-4 py-4 font-mono text-xs font-medium">{order._id}</th>
              <td className="max-w-48 break-words px-4 py-4">{order.buyerName}</td>
              <td className="max-w-64 break-words px-4 py-4">{order.batchTitle}</td>
              <td className="px-4 py-4">{order.cropName}</td>
              <td className="whitespace-nowrap px-4 py-4">{number.format(order.quantityKg)} kg</td>
              <td className="whitespace-nowrap px-4 py-4">{money.format(order.totalAmount)}</td>
              <td className="px-4 py-4"><StatusBadge value={order.paymentStatus} /></td>
              <td className="px-4 py-4"><StatusBadge value={order.status} /></td>
              <td className="whitespace-nowrap px-4 py-4"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      {result.meta.totalPages > 0 && <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page <= 1} onClick={() => goToPage(result.meta.page - 1)}>Previous</Button>
        <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</span>
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page >= result.meta.totalPages} onClick={() => goToPage(result.meta.page + 1)}>Next</Button>
      </div>}
    </>}
  </section>;
}
