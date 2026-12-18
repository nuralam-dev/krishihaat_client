"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getOperatorPayments, PAYMENT_HISTORY_STATUSES, parseOperatorPaymentsQuery,
  type OperatorPaymentsResult, type PaymentHistoryStatus,
} from "@/lib/operator-payments";
import { getBuyerPayments, type BuyerPaymentsResult } from "@/lib/buyer-payments";
import { useDashboard } from "./DashboardGuard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control mt-2";
const badgeStyles: Record<PaymentHistoryStatus, string> = {
  VALID: "bg-primary/10 text-primary",
  FAILED: "bg-destructive/10 text-destructive",
  CANCELLED: "bg-muted text-muted-foreground",
};
type PaymentsResult = OperatorPaymentsResult | BuyerPaymentsResult;
type PaymentsRole = "user" | "operator";
type LoadState = { key: string; result: PaymentsResult; error?: never } | { key: string; error: string; result?: never };

function PaymentsSkeleton() {
  return <div role="status" aria-label="Loading payments" className="space-y-3">
    <span className="sr-only">Loading payments…</span>
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

export function PaymentHistory({ role = "operator" }: { role?: PaymentsRole }) {
  const { profile } = useDashboard();
  if (profile.role !== role) return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <h1>Payment History</h1><p role="alert">This page is available to {role === "user" ? "buyer" : "operator"} accounts only.</p>
  </section>;
  return <Payments key={`${role}:${profile.email}`} role={role} />;
}

function Payments({ role }: { role: PaymentsRole }) {
  const buyer = role === "user";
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
        const result = await (buyer ? getBuyerPayments : getOperatorPayments)(parsed.data, token, controller.signal);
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
  }, [queryString, requestKey, pathname, router, buyer]);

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
  return <section aria-labelledby="payment-history-title" className="min-w-0 space-y-5">
    <div><h1 id="payment-history-title">Payment History</h1><p className="mt-2 text-sm text-muted-foreground">{buyer ? "Track payments for your crop orders." : "Payment records associated with your harvest batches."}</p></div>
    <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div><label htmlFor="payments-status" className="text-sm font-medium">Payment status</label>
        <select id="payments-status" value={status} onChange={(event) => filter(event.target.value)} className={controlClass}>
          <option value="">All</option>
          {PAYMENT_HISTORY_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <Button type="button" variant="outline" className="min-h-11 self-end" onClick={resetFilters}>Reset filter</Button>
    </div>
    {loading ? <PaymentsSkeleton /> : current.error ? <div className="space-y-3 rounded-2xl border bg-card p-5">
      <p role="alert" className="text-destructive">{current.error}</p>
      <Button type="button" className="min-h-11" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0 ? <p role="status" className="rounded-2xl border border-primary/10 bg-card p-5 text-sm text-muted-foreground">No payment records yet.</p> : <>
        <p className="text-sm text-muted-foreground">{number.format(result.meta.total)} payments · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <div className={buyer ? "table-panel hidden md:block" : "table-panel"}>
          <table className={`w-full ${buyer ? "min-w-[760px]" : "min-w-[1000px]"} border-collapse text-left text-sm`}>
            <caption className="sr-only">{buyer ? "Payment history for your crop orders" : "Payment history for your harvest batches"}</caption>
            <thead className="bg-background/80 text-muted-foreground"><tr>{(buyer ? ["Transaction ID", "Crop", "Payment method", "Amount", "Payment status", "Date"] : ["Transaction ID", "Order ID", "Crop", "Buyer email", "Amount", "Payment status", "Date"]).map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-xs font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((payment) => <tr key={`${payment.orderId}:${payment.tranId}:${payment.createdAt}`}>
              <th scope="row" className="max-w-64 break-all px-4 py-3.5 font-mono text-xs font-medium">{payment.tranId}</th>
              {!buyer && <td className="px-4 py-3.5 font-mono text-xs">{payment.orderId}</td>}
              <td className="px-4 py-3.5">{payment.cropName}</td>
              <td className="max-w-64 break-all px-4 py-3.5">{buyer ? paymentMethod(payment) : "buyerEmail" in payment ? payment.buyerEmail : ""}</td>
              <td className="whitespace-nowrap px-4 py-3.5">{money.format(payment.amount)}</td>
              <td className="px-4 py-3.5"><span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${badgeStyles[payment.status]}`}>{payment.status}</span></td>
              <td className="whitespace-nowrap px-4 py-3.5"><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></td>
            </tr>)}</tbody>
          </table>
        </div>
        {buyer && <ul aria-label="Payment history" className="space-y-3 md:hidden">
          {result.data.map((payment) => <li key={`${payment.orderId}:${payment.tranId}:${payment.createdAt}`} className="space-y-4 rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="min-w-0 break-words text-base font-semibold">{payment.cropName}</h2>
              <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${badgeStyles[payment.status]}`}>{payment.status}</span>
            </div>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-muted-foreground">Transaction ID</dt><dd className="mt-1 break-all font-mono text-xs">{payment.tranId}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Amount</dt><dd className="font-medium">{money.format(payment.amount)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Payment method</dt><dd className="break-all">{paymentMethod(payment)}</dd></div>
              <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Date</dt><dd><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></dd></div>
            </dl>
          </li>)}
        </ul>}
      </>}
      {result.meta.totalPages > 0 && <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page <= 1} onClick={() => goToPage(result.meta.page - 1)}>Previous</Button>
        <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</span>
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page >= result.meta.totalPages} onClick={() => goToPage(result.meta.page + 1)}>Next</Button>
      </div>}
    </>}
  </section>;
}

function paymentMethod(payment: PaymentsResult["data"][number]) {
  return ("cardType" in payment && payment.cardType?.trim()) || "Not available";
}
