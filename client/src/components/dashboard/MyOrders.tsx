"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckoutFeedback, usePaymentCheckout } from "@/components/payment/PaymentCheckout";
import { Package, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { getBuyerOrders, type BuyerOrder, type BuyerOrdersResult } from "@/lib/buyer-orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/operator-orders";
import { useDashboard } from "./DashboardGuard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const badgeStyles = {
  pending: "bg-amber-50 text-amber-800", confirmed: "bg-secondary text-secondary-foreground",
  dispatched: "bg-blue-50 text-blue-800", delivered: "bg-primary/10 text-primary",
  failed: "bg-destructive/10 text-destructive", cancelled: "bg-destructive/10 text-destructive",
  unpaid: "bg-muted text-muted-foreground", paid: "bg-primary/10 text-primary",
  refund_pending: "bg-amber-50 text-amber-800",
};
function Badge({ value }: { value: keyof typeof badgeStyles }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize ${badgeStyles[value]}`}>{value.replaceAll("_", " ")}</span>;
}
function Product({ order }: { order: BuyerOrder }) {
  const [failed, setFailed] = useState(false);
  const safeImage = /^https?:\/\//i.test(order.image) || (order.image.startsWith("/") && !order.image.startsWith("//"));
  return <div className="flex min-w-0 items-center gap-3">
    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-primary">
      {safeImage && !failed ? (
        // API thumbnails have arbitrary origins; native images support these without an origin allowlist.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={order.image} alt="" width={56} height={56} loading="lazy" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : <Sprout aria-hidden="true" className="size-6" />}
    </div>
    <div className="min-w-0"><p className="break-words font-semibold text-foreground">{order.batchTitle}</p><p className="mt-1 break-words text-xs text-muted-foreground">{order.cropName} · {order.farmName}</p></div>
  </div>;
}
function HarvestLink({ order }: { order: BuyerOrder }) {
  return <Link href={`/harvest-batches/${encodeURIComponent(order.batchId)}`} className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-medium text-primary underline underline-offset-4">View Harvest<span className="sr-only">: {order.batchTitle}</span></Link>;
}
export function MyOrders() {
  const { profile } = useDashboard();
  if (profile.role !== "user") return <p role="alert">My Orders is available to buyer accounts only.</p>;
  return <BuyerOrders key={profile.id} />;
}
type State = { key: string; result: BuyerOrdersResult; error?: never } | { key: string; error: string; result?: never };
function BuyerOrders() {
  const checkout = usePaymentCheckout();
  function paymentAction(order: BuyerOrder) {
    if (order.status !== "pending" || order.paymentStatus !== "unpaid") return null;
    return <Button type="button" className="min-h-11" disabled={checkout.busy || (checkout.state?.orderId === order._id && checkout.state.uncertain)} onClick={() => { void checkout.start(order._id); }}>
      {checkout.busy && checkout.state?.orderId === order._id ? "Opening secure checkout…" : "Pay with Stripe"}
      <span className="sr-only"> for {order.batchTitle}</span>
    </Button>;
  }
  const [query, setQuery] = useState<{ page: number; status: OrderStatus | "" }>({ page: 1, status: "" });
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const { page, status } = query;
  const key = JSON.stringify([page, status, attempt]);
  const current = state?.key === key ? state : null;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const result = await getBuyerOrders(page, status, token, controller.signal);
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, result.meta.totalPages);
        if (page > lastPage) { setQuery({ page: lastPage, status }); return; }
        setState({ key, result });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ key, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the order service. Please retry." : reason instanceof Error ? reason.message : "Unable to load orders. Please retry." });
      }
    }
    void load();
    return () => controller.abort();
  }, [page, status, key]);
  const result = current?.result;
  return <section aria-labelledby="my-orders-title" className="min-w-0 space-y-6">
    <div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary"><Package aria-hidden="true" className="size-6" /></span><div><h1 id="my-orders-title">My Orders</h1><p className="mt-1 text-sm text-muted-foreground">Your farm-fresh harvests, from order to delivery.</p></div></div>
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border bg-card p-5">
      <div className="w-full sm:w-64"><label htmlFor="buyer-order-status" className="text-sm font-medium">Order status</label><select id="buyer-order-status" className="form-control mt-2 capitalize" value={status} onChange={(event) => setQuery({ page: 1, status: event.target.value as OrderStatus | "" })}><option value="">All statuses</option>{ORDER_STATUSES.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></div>
      {result && <p aria-live="polite" className="text-sm text-muted-foreground">{number.format(result.meta.total)} orders</p>}
    </div>
    <CheckoutFeedback state={checkout.state} />
    {!current ? <div role="status" className="space-y-3"><span className="sr-only">Loading orders…</span>{Array.from({ length: 4 }, (_, index) => <div key={index} aria-hidden="true" className="h-24 rounded-2xl bg-muted motion-safe:animate-pulse" />)}</div>
      : current.error ? <div className="space-y-4 rounded-2xl border bg-card p-6"><p role="alert" className="text-destructive">{current.error}</p><Button onClick={() => setAttempt((value) => value + 1)} className="min-h-11">Retry</Button></div>
      : result && (result.data.length === 0 ? <div role="status" className="rounded-2xl border bg-card p-8 text-center"><Package aria-hidden="true" className="mx-auto mb-3 size-8 text-muted-foreground" /><h2 className="text-lg font-semibold">{status ? "No matching orders" : "No orders yet"}</h2><p className="mt-2 text-sm text-muted-foreground">{status ? "Choose another status to see more orders." : "Your harvest orders will appear here."}</p></div> : <>
        <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block"><table className="w-full min-w-[950px] text-left text-sm"><caption className="sr-only">Your harvest orders</caption><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["Harvest / Farm", "Quantity", "Total amount", "Harvest date", "Status", ""].map((heading) => <th key={heading} scope="col" className="px-5 py-4">{heading || <span className="sr-only">Details</span>}</th>)}</tr></thead><tbody className="divide-y">{result.data.map((order) => <tr key={order._id} className="hover:bg-muted/30"><th scope="row" className="max-w-80 px-5 py-5 font-normal"><Product order={order} /></th><td className="whitespace-nowrap px-5 py-5">{number.format(order.quantityKg)} kg</td><td className="whitespace-nowrap px-5 py-5 font-semibold">{money.format(order.totalAmount)}</td><td className="whitespace-nowrap px-5 py-5"><time dateTime={order.harvestDate}>{date.format(new Date(order.harvestDate))}</time></td><td className="px-5 py-5"><div className="flex flex-col items-start gap-2"><Badge value={order.status} /><Badge value={order.paymentStatus} /></div></td><td className="px-5 py-5"><div className="flex flex-col items-start gap-2"><HarvestLink order={order} />{paymentAction(order)}</div></td></tr>)}</tbody></table></div>
        <div className="space-y-4 md:hidden">{result.data.map((order) => <article key={order._id} aria-label={order.batchTitle} className="space-y-4 rounded-2xl border bg-card p-5"><Product order={order} /><div className="flex flex-wrap gap-2"><Badge value={order.status} /><Badge value={order.paymentStatus} /></div><dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-muted-foreground">Quantity</dt><dd className="mt-1 font-medium">{number.format(order.quantityKg)} kg</dd></div><div><dt className="text-xs text-muted-foreground">Total amount</dt><dd className="mt-1 font-semibold">{money.format(order.totalAmount)}</dd></div><div className="col-span-2"><dt className="text-xs text-muted-foreground">Harvest date</dt><dd className="mt-1"><time dateTime={order.harvestDate}>{date.format(new Date(order.harvestDate))}</time></dd></div></dl><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-2"><HarvestLink order={order} />{paymentAction(order)}</div></article>)}</div>
      </>)}
    {result && result.meta.totalPages > 0 && <nav aria-label="Orders pagination" className="flex items-center justify-between gap-3"><Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => setQuery({ page: page - 1, status })}>Previous</Button><span aria-live="polite" className="text-center text-sm text-muted-foreground">Page {result.meta.page} of {result.meta.totalPages}</span><Button variant="outline" className="min-h-11" disabled={page >= result.meta.totalPages} onClick={() => setQuery({ page: page + 1, status })}>Next</Button></nav>}
  </section>;
}
