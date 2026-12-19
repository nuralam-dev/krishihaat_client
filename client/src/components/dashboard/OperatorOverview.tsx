"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Banknote, Check, CheckCircle2, CircleAlert, Clock3, Leaf, Package, Plus, Receipt, ShoppingBasket, Sprout } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { getOperatorDashboard, type OperatorDashboardData } from "@/lib/operator-dashboard";
import { useDashboard } from "./DashboardGuard";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const compactMoney = new Intl.NumberFormat("en-BD", { notation: "compact", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const month = new Intl.DateTimeFormat("en-BD", { month: "short", year: "2-digit", timeZone: "Asia/Dhaka" });
const monthLabel = (value: string) => month.format(new Date(`${value}-01T00:00:00+06:00`));
const todayLabel = new Intl.DateTimeFormat("en-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date());
const cards = [
  { field: "totalHarvests", label: "Total harvests", icon: Leaf, tone: "bg-primary/10 text-primary" },
  { field: "activeHarvests", label: "Active harvests", icon: Sprout, tone: "bg-emerald-50 text-emerald-700" },
  { field: "totalOrders", label: "Total orders", icon: ShoppingBasket, tone: "bg-lime-50 text-lime-700" },
  { field: "pendingOrders", label: "Pending orders", icon: Clock3, tone: "bg-amber-50 text-amber-700" },
  { field: "deliveredOrders", label: "Delivered orders", icon: CheckCircle2, tone: "bg-teal-50 text-teal-700" },
  { field: "totalRevenue", label: "Total revenue", icon: Banknote, tone: "bg-primary text-primary-foreground" },
] as const;

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-BD", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function VerificationChip({ verified }: { verified: boolean }) {
  return verified
    ? <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-primary/20 bg-secondary px-3.5 py-2 text-xs font-semibold text-primary">
        <Check className="size-3.5" aria-hidden="true" /> Verified operator
      </span>
    : <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent-foreground">
        <Clock3 className="size-3.5" aria-hidden="true" /> Verification pending
      </span>;
}

function QuickActions({ verified }: { verified: boolean }) {
  const outline = buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" });
  return (
    <nav aria-label="Operator quick actions" className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Quick actions</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {verified && <Link href="/dashboard/operator/add-harvest" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>
          <Plus className="size-4" aria-hidden="true" /> Add harvest
        </Link>}
        <Link href="/dashboard/operator/my-harvests" prefetch={false} className={outline}>
          <Leaf className="size-4" aria-hidden="true" /> My harvests
        </Link>
        <Link href="/dashboard/operator/orders" prefetch={false} className={outline}>
          <Package className="size-4" aria-hidden="true" /> Manage orders
        </Link>
        <Link href="/dashboard/operator/payments" prefetch={false} className={outline}>
          <Receipt className="size-4" aria-hidden="true" /> Payment history
        </Link>
      </div>
    </nav>
  );
}

function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading operator dashboard" className="min-w-0 space-y-5">
      <span className="sr-only">Loading dashboard…</span>
      <div aria-hidden="true" className="space-y-2.5">
        <div className="h-3 w-48 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
        <div className="h-8 w-72 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
        <div className="h-4 w-96 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
      </div>
      <div aria-hidden="true" className="h-24 rounded-2xl bg-muted motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
        {cards.map(({ field }) => <div key={field} aria-hidden="true" className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
      </div>
      <div aria-hidden="true" className="h-80 rounded-2xl bg-muted motion-safe:animate-pulse" />
      <div aria-hidden="true" className="h-52 rounded-2xl bg-muted motion-safe:animate-pulse" />
    </div>
  );
}

export function OperatorOverview() {
  const { profile } = useDashboard();
  if (profile.role !== "operator") return (
    <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>Operator overview</h1>
      <p role="alert">This dashboard is available to operator accounts only.</p>
    </section>
  );

  const firstName = profile.name.trim().split(/\s+/)[0] || "there";

  return (
    <section aria-labelledby="operator-overview" className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{todayLabel}</p>
          <h1 id="operator-overview" className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}, {firstName}</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">Your harvests, orders and revenue at a glance.</p>
        </div>
        <VerificationChip verified={profile.isVerified} />
      </header>
      <QuickActions verified={profile.isVerified} />
      <OverviewResults key={profile.email} verified={profile.isVerified} />
    </section>
  );
}

function OverviewResults({ verified }: { verified: boolean }) {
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
  if (current.error) return (
    <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium text-foreground">Unable to load your dashboard</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">{current.error}</p>
        </div>
      </div>
      <Button type="button" className="min-h-11 shrink-0" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
    </div>
  );
  const data = current.data;
  if (!data) return null;
  const noActivity = data.totalHarvests === 0 && data.totalOrders === 0 && data.totalRevenue === 0;

  return (
    <>
      {noActivity && <EmptyState
        icon={Sprout}
        title="No activity yet"
        description="Your dashboard will update as soon as harvests, orders or payments are recorded."
        action={verified
          ? <Link href="/dashboard/operator/add-harvest" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>
              <Plus className="size-4" aria-hidden="true" /> Add your first harvest
            </Link>
          : <p className="text-sm text-muted-foreground">Complete admin verification to publish your first harvest.</p>}
      />}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 xl:gap-4">
        {cards.map(({ field, label, icon: Icon, tone }) => (
          <div key={field} className="min-h-32 min-w-0 rounded-2xl border bg-card p-4 text-card-foreground motion-safe:transition-colors hover:border-primary/30 hover:bg-secondary/40 sm:p-5">
            <dt className="flex min-w-0 items-start justify-between gap-3 text-sm font-medium text-muted-foreground">
              <span className="min-w-0">{label}</span>
              <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
            </dt>
            <dd className="mt-4 break-words text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:text-3xl">
              {field === "totalRevenue" ? money.format(data[field]) : number.format(data[field])}
            </dd>
          </div>
        ))}
      </dl>
      <RevenueChart data={data.monthlyRevenue} />
      <RecentOrders orders={data.recentOrders.slice(0, 5)} />
    </>
  );
}

function RevenueChart({ data }: { data: OperatorDashboardData["monthlyRevenue"] }) {
  const months = [...data].sort((a, b) => a.month.localeCompare(b.month));
  const allZero = months.every((entry) => entry.revenue === 0);
  return (
    <section aria-labelledby="monthly-revenue-title" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <div>
        <h2 id="monthly-revenue-title" className="text-base font-semibold tracking-tight sm:text-lg">Monthly revenue</h2>
        <p className="mt-1 text-xs text-muted-foreground">Last six months · BDT · Asia/Dhaka</p>
      </div>
      {allZero
        ? <EmptyState icon={Banknote} title="No revenue recorded" description="Revenue from delivered orders will appear here over the last six months." className="border-0 bg-transparent py-8" />
        : <div className="h-64 min-w-0 sm:h-72" aria-label="Revenue by month in BDT">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={months} accessibilityLayer margin={{ top: 12, right: 4, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeOpacity={0.65} strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} tickMargin={10} />
                <YAxis tickFormatter={(value: number) => `৳${compactMoney.format(value)}`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickCount={5} />
                <Tooltip labelFormatter={(value) => monthLabel(String(value))} formatter={(value) => [money.format(Number(value)), "Revenue"]} contentStyle={{ backgroundColor: "var(--card)", color: "var(--card-foreground)", borderColor: "var(--border)", borderRadius: "0.75rem", padding: "10px 12px", fontSize: 12, boxShadow: "0 4px 16px rgb(23 56 42 / 0.06)" }} labelStyle={{ color: "var(--primary)", fontWeight: 600, marginBottom: 4 }} itemStyle={{ color: "var(--primary)" }} wrapperStyle={{ maxWidth: "calc(100% - 16px)" }} cursor={{ fill: "var(--secondary)", fillOpacity: 0.5 }} />
                <Bar dataKey="revenue" name="Revenue" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>}
      <table className="sr-only"><caption>Monthly revenue in BDT</caption><thead><tr><th scope="col">Month</th><th scope="col">Revenue</th></tr></thead><tbody>{months.map((entry) => <tr key={entry.month}><th scope="row">{monthLabel(entry.month)}</th><td>{money.format(entry.revenue)}</td></tr>)}</tbody></table>
    </section>
  );
}

function RecentOrders({ orders }: { orders: OperatorDashboardData["recentOrders"] }) {
  return (
    <section aria-labelledby="recent-orders-title" className="min-w-0 overflow-hidden rounded-2xl border bg-card text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 id="recent-orders-title" className="text-base font-semibold tracking-tight sm:text-lg">Recent orders</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Your five most recent orders</p>
        </div>
        <Link href="/dashboard/operator/orders" prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-primary motion-safe:transition-colors hover:bg-secondary">
          View all orders <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      {orders.length === 0
        ? <EmptyState icon={ShoppingBasket} title="No orders yet" description="Orders placed on your open harvest batches will be listed here." className="border-0 bg-transparent" />
        : <>
            <ul role="list" aria-label="Recent orders" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:hidden">
              {orders.map((order) => (
                <li key={order._id} className="min-w-0 rounded-xl border bg-background/60 p-4">
                  <p className="break-words text-sm font-semibold text-primary">{order.batchTitle}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">{order.cropName}</p>
                  <div className="mt-3 text-sm"><p className="break-words font-medium">{order.buyerName}</p><p className="mt-0.5 break-all text-xs text-muted-foreground">{order.buyerEmail}</p></div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                    <div className="min-w-0"><dt className="text-muted-foreground">Order ID</dt><dd className="mt-1 break-all font-mono text-[10px]">{order._id}</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Order date</dt><dd className="mt-1"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Quantity</dt><dd className="mt-1 break-words font-medium tabular-nums">{number.format(order.quantityKg)} kg</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Total amount</dt><dd className="mt-1 break-words font-semibold text-primary tabular-nums">{money.format(order.totalAmount)}</dd></div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span><span className="sr-only">Payment status: </span><StatusBadge value={order.paymentStatus} /></span>
                    <span><span className="sr-only">Order status: </span><StatusBadge value={order.status} /></span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden xl:block">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <caption className="sr-only">Your five most recent orders</caption>
                <thead className="bg-muted/40 text-muted-foreground"><tr>{["Order ID", "Buyer", "Harvest", "Quantity", "Total amount", "Payment status", "Order status", "Order date"].map((heading) => <th key={heading} scope="col" className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
                <tbody className="divide-y divide-border/60">{orders.map((order) => (
                  <tr key={order._id} className="motion-safe:transition-colors hover:bg-secondary/50">
                    <th scope="row" className="break-all px-3 py-3 font-mono text-[10px] font-medium">{order._id}</th>
                    <td className="break-words px-3 py-3"><p className="font-medium">{order.buyerName}</p><p className="mt-1 break-all text-[11px] text-muted-foreground">{order.buyerEmail}</p></td>
                    <td className="break-words px-3 py-3"><p className="font-medium">{order.batchTitle}</p><p className="mt-1 text-[11px] text-muted-foreground">{order.cropName}</p></td>
                    <td className="break-words px-3 py-3 tabular-nums">{number.format(order.quantityKg)} kg</td>
                    <td className="break-words px-3 py-3 font-semibold text-primary tabular-nums">{money.format(order.totalAmount)}</td>
                    <td className="px-3 py-3"><StatusBadge value={order.paymentStatus} /></td>
                    <td className="px-3 py-3"><StatusBadge value={order.status} /></td>
                    <td className="whitespace-nowrap px-3 py-3"><time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>}
    </section>
  );
}
