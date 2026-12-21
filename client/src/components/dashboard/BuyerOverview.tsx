"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  ClipboardList,
  CircleAlert,
  PackageCheck,
  Scale,
  ShoppingBag,
  Sprout,
  UserRound,
  WalletCards,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { getBuyerOverview, type BuyerOverviewData } from "@/lib/buyer-overview";
import { useDashboard } from "./DashboardGuard";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const todayLabel = new Intl.DateTimeFormat("en-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date());

const cards = [
  { field: "totalOrders", label: "Total orders", icon: ShoppingBag, tone: "bg-primary/10 text-primary" },
  { field: "activeOrders", label: "Active orders", icon: PackageCheck, tone: "bg-emerald-50 text-emerald-700" },
  { field: "totalKgPurchased", label: "Total kg purchased", icon: Scale, tone: "bg-lime-50 text-lime-700" },
  { field: "totalSpent", label: "Total spent", icon: Banknote, tone: "bg-teal-50 text-teal-700" },
] as const;

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-BD", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function QuickActions() {
  const outline = buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" });
  return (
    <nav aria-label="Buyer quick actions" className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Quick actions</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <Link href="/harvest-batches" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>
          <Sprout className="size-4" aria-hidden="true" /> Browse harvests
        </Link>
        <Link href="/dashboard/user/orders" prefetch={false} className={outline}>
          <ClipboardList className="size-4" aria-hidden="true" /> My orders
        </Link>
        <Link href="/dashboard/user/payments" prefetch={false} className={outline}>
          <WalletCards className="size-4" aria-hidden="true" /> Payment history
        </Link>
        <Link href="/dashboard/profile" prefetch={false} className={outline}>
          <UserRound className="size-4" aria-hidden="true" /> Profile
        </Link>
      </div>
    </nav>
  );
}

function OverviewSkeleton() {
  return (
    <div role="status" aria-label="Loading buyer dashboard" className="min-w-0 space-y-5">
      <span className="sr-only">Loading dashboard…</span>
      <div aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ field }) => <div key={field} className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
      </div>
      <div aria-hidden="true" className="h-80 rounded-2xl bg-muted motion-safe:animate-pulse" />
    </div>
  );
}

export function BuyerOverview() {
  const { profile } = useDashboard();
  if (profile.role !== "user") return (
    <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>Buyer overview</h1>
      <p role="alert">This dashboard is available to buyer accounts only.</p>
    </section>
  );

  const firstName = profile.name.trim().split(/\s+/)[0] || "there";

  return (
    <section aria-labelledby="buyer-overview" className="min-w-0 space-y-5">
      <header className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{todayLabel}</p>
        <h1 id="buyer-overview" className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}, {firstName}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">Your orders, harvests and spending at a glance.</p>
      </header>
      <QuickActions />
      <OverviewResults key={profile.id} />
    </section>
  );
}

function OverviewResults() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ attempt: number; data?: BuyerOverviewData; error?: string } | null>(null);
  const current = state?.attempt === attempt ? state : null;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const data = await getBuyerOverview(token, controller.signal);
        if (!controller.signal.aborted) setState({ attempt, data });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ attempt, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the order service. Please retry."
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

  return (
    <>
      {data.totalOrders === 0 && <EmptyState
        icon={ShoppingBag}
        title="No orders yet"
        description="Browse open harvests and place your first order to see it tracked here."
        action={<Link href="/harvest-batches" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>
          <Sprout className="size-4" aria-hidden="true" /> Browse harvests
        </Link>}
      />}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {cards.map(({ field, label, icon: Icon, tone }) => (
          <div key={field} className="min-h-32 min-w-0 rounded-2xl border bg-card p-4 text-card-foreground motion-safe:transition-colors hover:border-primary/30 hover:bg-secondary/40 sm:p-5">
            <dt className="flex min-w-0 items-start justify-between gap-3 text-sm font-medium text-muted-foreground">
              <span className="min-w-0">{label}</span>
              <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
            </dt>
            <dd className="mt-4 break-words text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:text-3xl">
              {field === "totalSpent" ? money.format(data.totalSpent)
                : field === "totalKgPurchased" ? `${number.format(data.totalKgPurchased)} kg`
                : number.format(data[field])}
            </dd>
          </div>
        ))}
      </dl>
      <RecentOrders orders={data.recentOrders} />
    </>
  );
}

function RecentOrders({ orders }: { orders: BuyerOverviewData["recentOrders"] }) {
  return (
    <section aria-labelledby="recent-orders-title" className="min-w-0 overflow-hidden rounded-2xl border bg-card text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <h2 id="recent-orders-title" className="text-base font-semibold tracking-tight sm:text-lg">Recent orders</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Your five most recent orders</p>
        </div>
        <Link href="/dashboard/user/orders" prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-primary motion-safe:transition-colors hover:bg-secondary">
          View all orders <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      {orders.length === 0
        ? <EmptyState icon={ShoppingBag} title="No orders yet" description="Orders you place on open harvest batches will be listed here." className="border-0 bg-transparent" />
        : <>
            <ul role="list" aria-label="Recent orders" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5 xl:hidden">
              {orders.map((order) => (
                <li key={order._id} className="min-w-0 rounded-xl border bg-background/60 p-4">
                  <p className="break-words text-sm font-semibold text-primary">{order.batchTitle}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">{order.cropName} · {order.farmName}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0"><dt className="text-muted-foreground">Quantity</dt><dd className="mt-1 font-medium tabular-nums">{number.format(order.quantityKg)} kg</dd></div>
                    <div className="min-w-0"><dt className="text-muted-foreground">Total amount</dt><dd className="mt-1 font-semibold tabular-nums">{money.format(order.totalAmount)}</dd></div>
                    <div className="col-span-2 min-w-0"><dt className="text-muted-foreground">Harvest date</dt><dd className="mt-1"><time dateTime={order.harvestDate}>{date.format(new Date(order.harvestDate))}</time></dd></div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span><span className="sr-only">Order status: </span><StatusBadge value={order.status} /></span>
                    <span><span className="sr-only">Payment status: </span><StatusBadge value={order.paymentStatus} /></span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden xl:block">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <caption className="sr-only">Your five most recent orders</caption>
                <thead className="bg-muted/40 text-muted-foreground"><tr>{["Harvest", "Quantity", "Total amount", "Harvest date", "Order status", "Payment status"].map((heading) => <th key={heading} scope="col" className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>)}</tr></thead>
                <tbody className="divide-y divide-border/60">{orders.map((order) => (
                  <tr key={order._id} className="motion-safe:transition-colors hover:bg-secondary/50">
                    <th scope="row" className="break-words px-3 py-3 font-medium"><p>{order.batchTitle}</p><p className="mt-1 font-normal text-[11px] text-muted-foreground">{order.cropName} · {order.farmName}</p></th>
                    <td className="break-words px-3 py-3 tabular-nums">{number.format(order.quantityKg)} kg</td>
                    <td className="break-words px-3 py-3 font-semibold tabular-nums">{money.format(order.totalAmount)}</td>
                    <td className="whitespace-nowrap px-3 py-3"><time dateTime={order.harvestDate}>{date.format(new Date(order.harvestDate))}</time></td>
                    <td className="px-3 py-3"><StatusBadge value={order.status} /></td>
                    <td className="px-3 py-3"><StatusBadge value={order.paymentStatus} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>}
    </section>
  );
}
