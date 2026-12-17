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
  { field: "totalHarvests", label: "Total harvests", icon: Leaf },
  { field: "activeHarvests", label: "Active harvests", icon: Sprout },
  { field: "totalOrders", label: "Total orders", icon: ShoppingBasket },
  { field: "pendingOrders", label: "Pending orders", icon: Clock3 },
  { field: "deliveredOrders", label: "Delivered orders", icon: CheckCircle2 },
  { field: "totalRevenue", label: "Total revenue", icon: Banknote },
] as const;
const badgeStyles: Record<OrderStatus | PaymentStatus, string> = {
  pending: "bg-muted text-muted-foreground", confirmed: "bg-secondary text-secondary-foreground",
  dispatched: "bg-secondary text-secondary-foreground", delivered: "bg-primary/10 text-primary",
  failed: "bg-destructive/10 text-destructive", cancelled: "bg-destructive/10 text-destructive",
  unpaid: "bg-muted text-muted-foreground", paid: "bg-primary/10 text-primary",
  refund_pending: "bg-accent text-accent-foreground",
};

function StatusBadge({ value }: { value: OrderStatus | PaymentStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium capitalize ${badgeStyles[value]}`}>{value.replaceAll("_", " ")}</span>;
}

function OverviewSkeleton() {
  return <div role="status" aria-label="Loading operator dashboard" className="space-y-6">
    <span className="sr-only">Loading dashboard…</span>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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

  return <section aria-labelledby="operator-overview" className="space-y-6">
    <div><h1 id="operator-overview">Operator overview</h1><p className="mt-2 text-muted-foreground">Your harvests, orders and revenue at a glance.</p></div>
    <nav aria-label="Operator quick links" className="flex flex-wrap gap-3">
      {profile.isVerified && <Link href="/dashboard/operator/add-harvest" className={buttonVariants({ className: "min-h-11 gap-2" })}><Plus aria-hidden="true" className="size-4" />Add Harvest</Link>}
      <Link href="/dashboard/operator/my-harvests" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })}><Leaf aria-hidden="true" className="size-4" />My Harvests</Link>
      <Link href="/dashboard/operator/orders" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })}><Package aria-hidden="true" className="size-4" />Manage Orders</Link>
      <Link href="/dashboard/operator/payments" className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })}><Receipt aria-hidden="true" className="size-4" />Payment History</Link>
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
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map(({ field, label, icon: Icon }) => <div key={field} className="min-w-0 rounded-2xl border bg-card p-5 text-card-foreground">
        <dt className="flex items-center justify-between gap-3 text-sm text-muted-foreground">{label}<Icon aria-hidden="true" className="size-5 shrink-0 text-primary" /></dt>
        <dd className="mt-3 break-words text-3xl font-semibold">{field === "totalRevenue" ? money.format(data[field]) : number.format(data[field])}</dd>
      </div>)}
    </dl>
    <RevenueChart data={data.monthlyRevenue} />
    <RecentOrders orders={data.recentOrders.slice(0, 5)} />
  </>;
}

function RevenueChart({ data }: { data: OperatorDashboardData["monthlyRevenue"] }) {
  const months = [...data].sort((a, b) => a.month.localeCompare(b.month));
  return <section aria-labelledby="monthly-revenue-title" className="min-w-0 space-y-4 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
    <div><h2 id="monthly-revenue-title" className="text-xl font-semibold">Monthly revenue</h2><p className="mt-1 text-sm text-muted-foreground">Last six months · BDT · Asia/Dhaka</p></div>
    {months.every((entry) => entry.revenue === 0) && <p role="status" className="text-sm text-muted-foreground">No revenue recorded in the last six months.</p>}
    <div className="h-72 min-w-0" aria-label="Revenue by month in BDT">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={months} accessibilityLayer margin={{ top: 12, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} tickLine={false} axisLine={false} interval={0} />
          <YAxis tickFormatter={(value: number) => `৳${compactMoney.format(value)}`} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} tickLine={false} axisLine={false} width={72} />
          <Tooltip labelFormatter={(value) => monthLabel(String(value))} formatter={(value) => [money.format(Number(value)), "Revenue"]} contentStyle={{ backgroundColor: "var(--card)", color: "var(--card-foreground)", borderColor: "var(--border)", borderRadius: "0.75rem" }} cursor={{ fill: "var(--muted)" }} />
          <Bar dataKey="revenue" name="Revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={64} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <table className="sr-only"><caption>Monthly revenue in BDT</caption><thead><tr><th scope="col">Month</th><th scope="col">Revenue</th></tr></thead><tbody>{months.map((entry) => <tr key={entry.month}><th scope="row">{monthLabel(entry.month)}</th><td>{money.format(entry.revenue)}</td></tr>)}</tbody></table>
  </section>;
}

function RecentOrders({ orders }: { orders: OperatorDashboardData["recentOrders"] }) {
  return <section aria-labelledby="recent-orders-title" className="space-y-4">
    <h2 id="recent-orders-title" className="text-xl font-semibold">Recent orders</h2>
    {orders.length === 0 ? <p role="status" className="rounded-2xl border bg-card p-6">No orders yet.</p> : <div className="overflow-x-auto rounded-2xl border bg-card text-card-foreground">
      <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
        <caption className="sr-only">Your five most recent orders</caption>
        <thead className="bg-secondary text-secondary-foreground"><tr>{["Order ID", "Buyer", "Harvest", "Quantity", "Total amount", "Payment status", "Order status", "Order date"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
        <tbody className="divide-y">{orders.map((order) => <tr key={order._id}>
          <th scope="row" className="px-4 py-4 font-mono text-xs font-medium">{order._id}</th>
          <td className="max-w-64 break-words px-4 py-4"><p>{order.buyerName}</p><p className="break-all text-xs text-muted-foreground">{order.buyerEmail}</p></td>
          <td className="max-w-64 break-words px-4 py-4"><p>{order.batchTitle}</p><p className="text-xs text-muted-foreground">{order.cropName}</p></td>
          <td className="whitespace-nowrap px-4 py-4">{number.format(order.quantityKg)} kg</td>
          <td className="whitespace-nowrap px-4 py-4">{money.format(order.totalAmount)}</td>
          <td className="px-4 py-4"><StatusBadge value={order.paymentStatus} /></td>
          <td className="px-4 py-4"><StatusBadge value={order.status} /></td>
          <td className="whitespace-nowrap px-4 py-4"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></td>
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
