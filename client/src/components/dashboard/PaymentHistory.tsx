"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, SlidersHorizontal, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getOperatorPayments, PAYMENT_HISTORY_STATUSES, parseOperatorPaymentsQuery,
  type OperatorPaymentsResult,
} from "@/lib/operator-payments";
import { getBuyerPayments, type BuyerPaymentsResult } from "@/lib/buyer-payments";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control";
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
    <div className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      {!buyer && <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />Filters</h2>}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-1.5"><label htmlFor="payments-status" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment status</label>
          <select id="payments-status" value={status} onChange={(event) => filter(event.target.value)} className={controlClass}>
            <option value="">All</option>
            {PAYMENT_HISTORY_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" className="min-h-11 self-end" disabled={!status} onClick={resetFilters}>Reset filter</Button>
      </div>
    </div>
    {loading ? <PaymentsSkeleton /> : current.error ? <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load payments</p><p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p></div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      {result.data.length === 0
        ? (buyer
          ? <p role="status" className="rounded-2xl border border-primary/10 bg-card p-5 text-sm text-muted-foreground">No payment records yet.</p>
          : <EmptyState icon={WalletCards} title="No payment records yet" description="Settled payments for your harvest orders will appear here." />)
        : <>
        <p className="text-sm text-muted-foreground">{number.format(result.meta.total)} payments · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
        <div className={buyer ? "table-panel hidden md:block" : "table-panel"}>
          <table className={`w-full ${buyer ? "min-w-[760px]" : "min-w-[1000px]"} border-collapse text-left text-sm`}>
            <caption className="sr-only">{buyer ? "Payment history for your crop orders" : "Payment history for your harvest batches"}</caption>
            <thead className={buyer ? "bg-background/80 text-muted-foreground" : "bg-muted/40 text-muted-foreground"}><tr>{(buyer ? ["Transaction ID", "Crop", "Payment method", "Amount", "Payment status", "Date"] : ["Transaction ID", "Order ID", "Crop", "Buyer email", "Amount", "Payment status", "Date"]).map((heading) => <th key={heading} scope="col" className={`px-4 py-3 ${buyer ? "text-xs font-semibold" : "text-[11px] font-semibold uppercase tracking-wide"}`}>{heading}</th>)}</tr></thead>
            <tbody className="divide-y">{result.data.map((payment) => <tr key={`${payment.orderId}:${payment.tranId}:${payment.createdAt}`} className={buyer ? undefined : "motion-safe:transition-colors hover:bg-secondary/50"}>
              <th scope="row" className="max-w-64 break-all px-4 py-3.5 font-mono text-xs font-medium">{payment.tranId}</th>
              {!buyer && <td className="px-4 py-3.5 font-mono text-xs">{payment.orderId}</td>}
              <td className="px-4 py-3.5">{payment.cropName}</td>
              <td className="max-w-64 break-all px-4 py-3.5">{buyer ? paymentMethod(payment) : "buyerEmail" in payment ? payment.buyerEmail : ""}</td>
              <td className="whitespace-nowrap px-4 py-3.5 font-medium tabular-nums">{money.format(payment.amount)}</td>
              <td className="px-4 py-3.5"><StatusBadge value={payment.status} /></td>
              <td className="whitespace-nowrap px-4 py-3.5"><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></td>
            </tr>)}</tbody>
          </table>
        </div>
        {buyer && <ul aria-label="Payment history" className="space-y-3 md:hidden">
          {result.data.map((payment) => <li key={`${payment.orderId}:${payment.tranId}:${payment.createdAt}`} className="space-y-4 rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className="min-w-0 break-words text-base font-semibold">{payment.cropName}</h2>
              <StatusBadge value={payment.status} />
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
      {result.meta.totalPages > 0 && (buyer
        ? <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page <= 1} onClick={() => goToPage(result.meta.page - 1)}>Previous</Button>
            <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</span>
            <Button type="button" variant="outline" className="min-h-11" disabled={loading || result.meta.page >= result.meta.totalPages} onClick={() => goToPage(result.meta.page + 1)}>Next</Button>
          </div>
        : <DashboardPagination page={result.meta.page} totalPages={result.meta.totalPages} disabled={loading} label="Payments" onChange={goToPage} />)}
    </>}
  </section>;
}

function paymentMethod(payment: PaymentsResult["data"][number]) {
  return ("cardType" in payment && payment.cardType?.trim()) || "Not available";
}
