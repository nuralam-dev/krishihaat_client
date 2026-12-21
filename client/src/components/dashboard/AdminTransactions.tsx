"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Banknote, CircleAlert, Inbox, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import {
  getAdminPayments, parseAdminPaymentsQuery, type AdminPaymentsResult,
} from "@/lib/admin-payments";
import { PAYMENT_HISTORY_STATUSES } from "@/lib/operator-payments";
import { useDashboard } from "./DashboardGuard";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control";
type LoadState = { key: string; result: AdminPaymentsResult; error?: never } | { key: string; error: string; result?: never };

const providerLabels: Record<string, string> = { stripe: "Stripe", sslcommerz: "SSLCommerz" };

function paymentMethod(provider?: string, cardType?: string): string {
  if (cardType) return cardType;
  if (provider && providerLabels[provider]) return providerLabels[provider];
  return "—";
}

function TransactionsSkeleton() {
  return <div role="status" aria-label="Loading transactions" className="space-y-3">
    <span className="sr-only">Loading transactions…</span>
    <div aria-hidden="true" className="h-24 rounded-2xl bg-muted motion-safe:animate-pulse" />
    <div aria-hidden="true" className="h-36 rounded-2xl bg-muted motion-safe:animate-pulse" />
    {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
  </div>;
}

export function AdminTransactions() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>Transactions</h1><p role="alert" className="text-muted-foreground">Transactions are available to admin accounts only.</p>
    </section>;
  }
  return <TransactionList key={profile.email} />;
}

function TransactionList() {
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
        const parsed = parseAdminPaymentsQuery(new URLSearchParams(queryString));
        if (!parsed.success) throw new Error("The payment filters or page are invalid. Choose valid filters or reset them.");
        const token = await getAccessToken();
        const result = await getAdminPayments(parsed.data, token, controller.signal);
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
            ? "Unable to connect to the payment service. Please retry."
            : reason instanceof Error && reason.message ? reason.message : "Unable to load transactions. Please retry.";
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

  return <section aria-labelledby="admin-transactions-title" className="min-w-0 space-y-5">
    <div><h1 id="admin-transactions-title">Transactions</h1><p className="mt-2 text-sm text-muted-foreground">Every payment attempt on the platform with its settlement status.</p></div>
    <div className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />Filters</h2>
        {filtersActive && <span className="rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">Filters active</span>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-1.5">
          <label htmlFor="admin-payment-status" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment status</label>
          <select id="admin-payment-status" value={status} onChange={(event) => filter(event.target.value)} className={controlClass}>
            <option value="">All payment statuses</option>
            {PAYMENT_HISTORY_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <Button type="button" variant="outline" className="min-h-11 self-end" disabled={!filtersActive && !current?.error} onClick={resetFilters}>Reset filters</Button>
      </div>
    </div>
    {loading ? <TransactionsSkeleton /> : current.error ? <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load transactions</p><p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p></div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setRetry((value) => value + 1)}>Retry</Button>
    </div> : result && <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/15 bg-secondary/60 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
            <Banknote className="size-4 text-primary" aria-hidden="true" /> Total valid revenue
          </p>
          <p className="mt-2 break-words text-2xl font-semibold tabular-nums text-primary sm:text-3xl">{money.format(result.totalValidRevenue)}</p>
          <p className="mt-1 text-xs text-muted-foreground">VALID payments only · first payment per order · all time</p>
        </div>
        <p className="text-sm tabular-nums text-muted-foreground">{number.format(result.meta.total)} transactions · Page {result.meta.page} of {Math.max(1, result.meta.totalPages)}</p>
      </div>
      {result.data.length === 0 ? (filtersActive
        ? <EmptyState icon={Inbox} title="No transactions match these filters" description="Adjust or reset the filters to see more transactions."
            action={<Button type="button" variant="outline" className="min-h-11" onClick={resetFilters}>Reset filters</Button>} />
        : <EmptyState icon={Inbox} title="No transactions yet" description="Payments recorded through Stripe and SSLCommerz will appear here." />)
       : <>
          <ul role="list" aria-label="All platform transactions" className="grid gap-3 lg:hidden">
            {result.data.map((payment) => (
              <li key={`${payment.orderId}-${payment.tranId}`} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-card-foreground">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-foreground">{payment.cropName}</p>
                    <p className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">{payment.tranId}</p>
                  </div>
                  <StatusBadge value={payment.status} />
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Amount</dt>
                    <dd className="mt-1 font-semibold text-primary tabular-nums">{money.format(payment.amount)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Payment method</dt>
                    <dd className="mt-1 break-words">{paymentMethod(payment.provider, payment.cardType)}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Buyer</dt>
                    <dd className="mt-1 break-all">{payment.buyerEmail}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Operator</dt>
                    <dd className="mt-1 break-all">{payment.operatorEmail}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <dt className="text-muted-foreground">Date</dt>
                    <dd className="mt-1"><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="table-panel hidden lg:block">
            <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
              <caption className="sr-only">All platform transactions</caption>
              <thead className="bg-muted/40 text-muted-foreground"><tr>{["Transaction ID", "Buyer", "Operator", "Crop", "Amount", "Payment method", "Status", "Date"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">{result.data.map((payment) => <tr key={`${payment.orderId}-${payment.tranId}`} className="motion-safe:transition-colors hover:bg-secondary/50">
                <th scope="row" className="max-w-48 break-all px-4 py-3.5 font-mono text-xs font-medium">{payment.tranId}</th>
                <td className="max-w-48 break-all px-4 py-3.5 text-xs">{payment.buyerEmail}</td>
                <td className="max-w-48 break-all px-4 py-3.5 text-xs">{payment.operatorEmail}</td>
                <td className="max-w-40 break-words px-4 py-3.5">{payment.cropName}</td>
                <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-primary tabular-nums">{money.format(payment.amount)}</td>
                <td className="whitespace-nowrap px-4 py-3.5">{paymentMethod(payment.provider, payment.cardType)}</td>
                <td className="px-4 py-3.5"><StatusBadge value={payment.status} /></td>
                <td className="whitespace-nowrap px-4 py-3.5"><time dateTime={payment.createdAt}>{date.format(new Date(payment.createdAt))}</time></td>
              </tr>)}</tbody>
            </table>
          </div>
        </>}
      <DashboardPagination page={result.meta.page} totalPages={result.meta.totalPages} disabled={loading} label="Transactions" onChange={goToPage} />
    </>}
  </section>;
}
