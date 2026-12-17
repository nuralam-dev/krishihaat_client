"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Banknote, CheckCircle2, Clock3, Leaf, Package, Plus, Receipt, ShoppingBasket, Sprout } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { getOperatorDashboard, type OperatorDashboardData } from "@/lib/operator-dashboard";
import type { OrderStatus, PaymentStatus } from "@/lib/operator-orders";
import { useDashboard } from "./DashboardGuard";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const compactMoney = new Intl.NumberFormat("en-BD", { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const month = new Intl.DateTimeFormat("en-BD", { month: "short", year: "2-digit", timeZone: "Asia/Dhaka" });
const monthLabel = (value: string) => month.format(new Date(`${value}-01T00:00:00+06:00`));
const cards = [
  { field: "totalHarvests", label: "Total harvests", icon: Leaf, tone: "bg-primary/10 text-primary" },
  { field: "activeHarvests", label: "Active harvests", icon: Sprout, tone: "bg-emerald-50 text-emerald-800" },
  { field: "totalOrders", label: "Total orders", icon: ShoppingBasket, tone: "bg-lime-50 text-lime-800" },
  { field: "pendingOrders", label: "Pending orders", icon: Clock3, tone: "bg-amber-50 text-amber-800" },
  { field: "deliveredOrders", label: "Delivered orders", icon: CheckCircle2, tone: "bg-teal-50 text-teal-800" },
  { field: "totalRevenue", label: "Total revenue", icon: Banknote, tone: "bg-secondary text-primary" },
] as const;
const badgeStyles: Record<OrderStatus | PaymentStatus, string> = {
  pending: "bg-muted text-muted-foreground", confirmed: "bg-secondary text-secondary-foreground",
  dispatched: "bg-secondary text-secondary-foreground", delivered: "bg-primary/10 text-primary",
  failed: "bg-destructive/10 text-destructive", cancelled: "bg-destructive/10 text-destructive",
  unpaid: "bg-muted text-muted-foreground", paid: "bg-primary/10 text-primary",
  refund_pending: "bg-accent text-accent-foreground",
};

function StatusBadge({ value }: { value: OrderStatus | PaymentStatus }) {
  return <span className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-[11px] font-medium capitalize leading-4 ${badgeStyles[value]}`}>{value.replaceAll("_", " ")}</span>;
}

function OverviewSkeleton() {
  return <div role="status" aria-label="Loading operator dashboard" className="min-w-0 space-y-5">
    <span className="sr-only">Loading dashboard…</span>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
      {cards.map(({ field }) => <div key={field} aria-hidden="true" className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
    </div>
    <div aria-hidden="true" className="h-80 rounded-2xl bg-muted motion-safe:animate-pulse" />
    <div aria-hidden="true" className="h-52 rounded-2xl bg-muted motion-safe:animate-pulse" />
  </div>;
}

export function OperatorOverview() {
  const { profile } = useDashboard();
  if (profile.role !== "operator") return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <h1>Operator overview</h1><p role="alert">This dashboard is available to operator accounts only.</p>
  </section>;

  return <section aria-labelledby="operator-overview" className="min-w-0 space-y-5">
    <div><h1 id="operator-overview" className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Operator overview</h1><p className="mt-2 text-sm text-muted-foreground">Your harvests, orders and revenue at a glance.</p></div>
    <nav aria-label="Operator quick links" className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 2xl:flex 2xl:flex-wrap">
      {profile.isVerified && <Link href="/dashboard/operator/add-harvest" className={buttonVariants({ className: "min-h-11 gap-2 rounded-xl px-4 text-sm motion-reduce:transition-none" })}><Plus aria-hidden="true" className="size-4" />Add Harvest</Link>}
      <Link href="/dashboard/operator/my-harvests" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 rounded-xl border-primary/10 bg-card px-4 text-sm text-primary hover:border-primary/25 hover:bg-secondary/60 motion-reduce:transition-none" })}><Leaf aria-hidden="true" className="size-4" />My Harvests</Link>
      <Link href="/dashboard/operator/orders" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 rounded-xl border-primary/10 bg-card px-4 text-sm text-primary hover:border-primary/25 hover:bg-secondary/60 motion-reduce:transition-none" })}><Package aria-hidden="true" className="size-4" />Manage Orders</Link>
      <Link href="/dashboard/operator/payments" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 rounded-xl border-primary/10 bg-card px-4 text-sm text-primary hover:border-primary/25 hover:bg-secondary/60 motion-reduce:transition-none" })}><Receipt aria-hidden="true" className="size-4" />Payment History</Link>
    </nav>
    <OverviewResults key={profile.email} />
  </section>;
}

function OverviewResults() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ attempt: number; data?: OperatorDashboardData; error?: string } | null>(null);
  const current = state?.attempt === attempt ? state : null;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const data = await getOperatorDashboard(token, controller.signal);
        if (!controller.signal.aborted) setState({ attempt, data });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ attempt, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the dashboard service. Please retry."
          : reason instanceof Error && reason.message ? reason.message : "Unable to load your dashboard. Please retry." });
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  if (!current) return <OverviewSkeleton />;
  if (current.error) return <div className="space-y-3 rounded-2xl border bg-card p-6">
    <p role="alert" className="text-destructive">{current.error}</p>
    <Button type="button" className="min-h-11" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
  </div>;
  const data = current.data;
  if (!data) return null;

  return <>
    {data.totalHarvests === 0 && data.totalOrders === 0 && data.totalRevenue === 0 && <p role="status" className="rounded-xl bg-secondary p-4 text-secondary-foreground">No harvest or order activity yet. Your dashboard will update as activity is recorded.</p>}
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
      {cards.map(({ field, label, icon: Icon, tone }) => <div key={field} className="min-h-32 min-w-0 rounded-2xl border border-primary/10 bg-card p-4 text-card-foreground hover:border-primary/20 motion-safe:transition-colors sm:p-5">
        <dt className="flex min-w-0 items-center justify-between gap-3 text-sm font-medium text-muted-foreground"><span>{label}</span><span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon aria-hidden="true" className="size-5" strokeWidth={1.75} /></span></dt>
        <dd className="mt-3 break-words text-[1.75rem] font-semibold leading-tight tracking-tight text-primary tabular-nums sm:text-3xl">{field === "totalRevenue" ? money.format(data[field]) : number.format(data[field])}</dd>
      </div>)}
    </dl>
    <RevenueChart data={data.monthlyRevenue} />
    <RecentOrders orders={data.recentOrders.slice(0, 5)} />
  </>;
}

function RevenueChart({ data }: { data: OperatorDashboardData["monthlyRevenue"] }) {
  const months = [...data].sort((a, b) => a.month.localeCompare(b.month));
  return <section aria-labelledby="monthly-revenue-title" className="min-w-0 space-y-4 rounded-2xl border border-primary/10 bg-card p-4 text-card-foreground sm:p-5">
    <div><h2 id="monthly-revenue-title" className="text-base font-semibold tracking-tight text-primary sm:text-lg">Monthly revenue</h2><p className="mt-1 text-xs text-muted-foreground">Last six months · BDT · Asia/Dhaka</p></div>
    {months.every((entry) => entry.revenue === 0) && <p role="status" className="text-sm text-muted-foreground">No revenue recorded in the last six months.</p>}
    <div className="h-64 min-w-0 sm:h-72" aria-label="Revenue by month in BDT">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={months} accessibilityLayer margin={{ top: 12, right: 4, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.65} strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} tickMargin={10} />
          <YAxis tickFormatter={(value: number) => `৳${compactMoney.format(value)}`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickCount={5} />
          <Tooltip labelFormatter={(value) => monthLabel(String(value))} formatter={(value) => [money.format(Number(value)), "Revenue"]} contentStyle={{ backgroundColor: "var(--card)", color: "var(--card-foreground)", borderColor: "var(--border)", borderRadius: "0.75rem", padding: "10px 12px", fontSize: 12, boxShadow: "0 4px 16px rgb(23 56 42 / 0.06)" }} labelStyle={{ color: "var(--primary)", fontWeight: 600, marginBottom: 4 }} itemStyle={{ color: "var(--primary)" }} wrapperStyle={{ maxWidth: "calc(100% - 16px)" }} cursor={{ fill: "var(--secondary)", fillOpacity: 0.5 }} />
          <Bar dataKey="revenue" name="Revenue" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <table className="sr-only"><caption>Monthly revenue in BDT</caption><thead><tr><th scope="col">Month</th><th scope="col">Revenue</th></tr></thead><tbody>{months.map((entry) => <tr key={entry.month}><th scope="row">{monthLabel(entry.month)}</th><td>{money.format(entry.revenue)}</td></tr>)}</tbody></table>
  </section>;
}

function RecentOrders({ orders }: { orders: OperatorDashboardData["recentOrders"] }) {
  return <section aria-labelledby="recent-orders-title" className="min-w-0 overflow-hidden rounded-2xl border border-primary/10 bg-card text-card-foreground">
    <div className="border-b border-border/70 px-4 py-4 sm:px-5">
      <h2 id="recent-orders-title" className="text-base font-semibold tracking-tight text-primary sm:text-lg">Recent orders</h2>
    </div>
    {orders.length === 0 ? <p role="status" className="p-5 text-sm text-muted-foreground">No orders yet.</p> : <>
      <ul role="list" aria-label="Recent orders" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:hidden">
        {orders.map((order) => <li key={order._id} className="min-w-0 rounded-xl border border-border/70 bg-background/50 p-4">
          <p className="break-words text-sm font-semibold text-primary">{order.batchTitle}</p>
          <p className="mt-1 break-words text-xs text-muted-foreground">{order.cropName}</p>
          <div className="mt-3 text-sm"><p className="break-words font-medium">{order.buyerName}</p><p className="mt-0.5 break-all text-xs text-muted-foreground">{order.buyerEmail}</p></div>
          <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border/70 pt-3 text-xs">
            <div className="min-w-0"><dt className="text-muted-foreground">Order ID</dt><dd className="mt-1 break-all font-mono text-[10px]">{order._id}</dd></div>
            <div className="min-w-0"><dt className="text-muted-foreground">Order date</dt><dd className="mt-1"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></dd></div>
            <div className="min-w-0"><dt className="text-muted-foreground">Quantity</dt><dd className="mt-1 break-words font-medium tabular-nums">{number.format(order.quantityKg)} kg</dd></div>
            <div className="min-w-0"><dt className="text-muted-foreground">Total amount</dt><dd className="mt-1 break-words font-semibold text-primary tabular-nums">{money.format(order.totalAmount)}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2"><span><span className="sr-only">Payment status: </span><StatusBadge value={order.paymentStatus} /></span><span><span className="sr-only">Order status: </span><StatusBadge value={order.status} /></span></div>
        </li>)}
      </ul>
      <div className="hidden xl:block">
        <table className="w-full table-fixed border-collapse text-left text-xs">
          <caption className="sr-only">Your five most recent orders</caption>
          <thead className="bg-muted/40 text-muted-foreground"><tr>{["Order ID", "Buyer", "Harvest", "Quantity", "Total amount", "Payment status", "Order status", "Order date"].map((heading) => <th key={heading} scope="col" className="px-3 py-3 text-[11px] font-medium">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-border/60">{orders.map((order) => <tr key={order._id} className="hover:bg-background/70 motion-safe:transition-colors">
            <th scope="row" className="break-all px-3 py-3 font-mono text-[10px] font-medium">{order._id}</th>
            <td className="break-words px-3 py-3"><p className="font-medium">{order.buyerName}</p><p className="mt-1 break-all text-[11px] text-muted-foreground">{order.buyerEmail}</p></td>
            <td className="break-words px-3 py-3"><p className="font-medium">{order.batchTitle}</p><p className="mt-1 text-[11px] text-muted-foreground">{order.cropName}</p></td>
            <td className="break-words px-3 py-3 tabular-nums">{number.format(order.quantityKg)} kg</td>
            <td className="break-words px-3 py-3 font-semibold text-primary tabular-nums">{money.format(order.totalAmount)}</td>
            <td className="px-3 py-3"><StatusBadge value={order.paymentStatus} /></td>
            <td className="px-3 py-3"><StatusBadge value={order.status} /></td>
            <td className="px-3 py-3"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </section>;
}
