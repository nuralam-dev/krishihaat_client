"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getOperatorPayments, PAYMENT_HISTORY_STATUSES, parseOperatorPaymentsQuery,
  type OperatorPaymentsResult, type PaymentHistoryStatus,
} from "@/lib/operator-payments";
import { useDashboard } from "./DashboardGuard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "mt-2 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground";
const badgeStyles: Record<PaymentHistoryStatus, string> = {
  VALID: "bg-primary/10 text-primary",
  FAILED: "bg-destructive/10 text-destructive",
  CANCELLED: "bg-muted text-muted-foreground",
};
type LoadState = { key: string; result: OperatorPaymentsResult; error?: never } | { key: string; error: string; result?: never };

function PaymentsSkeleton() {
  return <div role="status" aria-label="Loading payments" className="space-y-3">
    <span className="sr-only">Loading payments…</span>
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

export function PaymentHistory() {
  const { profile } = useDashboard();
  if (profile.role !== "operator") return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <h1>Payment History</h1><p role="alert">This page is available to operator accounts only.</p>
  </section>;
  return <OperatorPayments key={profile.email} />;
}

function OperatorPayments() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = search.toString();
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  const requestKey = JSON.stringify([queryString, retry]);
  const current = state?.key === requestKey ? state : null;
  const loading = !current;
  const status = PAYMENT_HISTORY_STATUSES.find((value) => value === search.get("status")) ?? "";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const parsed = parseOperatorPaymentsQuery(new URLSearchParams(queryString));
        if (!parsed.success) throw new Error("The payment status or page is invalid. Choose valid filters or reset them.");
        const token = await getAccessToken();
        const result = await getOperatorPayments(parsed.data, token, controller.signal);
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
          ? "Unable to connect to the payment service. Please retry."
          : reason instanceof Error && reason.message ? reason.message : "Unable to load payments. Please retry." });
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
  return <section aria-labelledby="payment-history-title" className="space-y-5">
    <div><h1 id="payment-history-title">Payment History</h1><p className="mt-2 text-muted-foreground">Payment records associated with your harvest batches.</p></div>
    <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div><label htmlFor="payments-status" className="text-sm font-medium">Payment status</label>
        <select id="payments-status" value={status} onChange={(event) => filter(event.target.value)} className={controlClass}>
          <option value="">All payment statuses</option>
          {PAYMENT_HISTORY_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <Button type="button" variant="outline" className="min-h-11 self-end" onClick={resetFilters}>Reset filter</Button>
    </div>
    {loading ? <PaymentsSkeleton /> : current.error ? <div className="space-y-3 rounded-2xl border bg-card p-5">
      <p role="alert" className="text-destructive">{current.error}</p>
      <Button type="button" className="min-h-11" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0 ? <p role="status" className="rounded-2xl border bg-card p-6">No payment records yet.</p> : <>
        <p className="text-sm text-muted-foreground">{number.format(result.meta.total)} payments · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <div className="overflow-x-auto rounded-2xl border bg-card text-card-foreground">
          <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
            <caption className="sr-only">Payment history for your harvest batches</caption>
            <thead className="bg-secondary text-secondary-foreground"><tr>{["Transaction ID", "Order ID", "Crop", "Buyer email", "Amount", "Payment status", "Date"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((payment) => <tr key={`${payment.orderId}:${payment.tranId}:${payment.createdAt}`}>
              <th scope="row" className="max-w-64 break-all px-4 py-4 font-mono text-xs font-medium">{payment.tranId}</th>
              <td className="px-4 py-4 font-mono text-xs">{payment.orderId}</td>
              <td className="px-4 py-4">{payment.cropName}</td>
              <td className="max-w-64 break-all px-4 py-4">{payment.buyerEmail}</td>
              <td className="whitespace-nowrap px-4 py-4">{money.format(payment.amount)}</td>
              <td className="px-4 py-4"><span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${badgeStyles[payment.status]}`}>{payment.status}</span></td>
              <td className="whitespace-nowrap px-4 py-4"><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></td>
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
