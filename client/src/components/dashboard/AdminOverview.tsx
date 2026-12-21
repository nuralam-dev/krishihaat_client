"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Banknote, CircleAlert, Clock3, Leaf, Receipt, ShieldCheck, Sprout, UserRound, UsersRound } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { getAdminStats, type AdminStats } from "@/lib/admin-stats";
import { useDashboard } from "./DashboardGuard";
import { EmptyState } from "./EmptyState";
import { RevenueChart } from "./RevenueChart";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const todayLabel = new Intl.DateTimeFormat("en-BD", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date());

const cards = [
  { field: "totalUsers", label: "Total users", icon: UsersRound, tone: "bg-primary/10 text-primary" },
  { field: "totalOperators", label: "Total operators", icon: UserRound, tone: "bg-emerald-50 text-emerald-700" },
  { field: "pendingOperators", label: "Pending verification", icon: Clock3, tone: "bg-amber-50 text-amber-700" },
  { field: "totalBatches", label: "Total batches", icon: Sprout, tone: "bg-lime-50 text-lime-700" },
  { field: "totalValidRevenue", label: "Total valid revenue", icon: Banknote, tone: "bg-primary text-primary-foreground" },
] as const;

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-BD", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function QuickNav() {
  const outline = buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" });
  const links = [
    { href: "/dashboard/admin/users", label: "Manage users", icon: UsersRound },
    { href: "/dashboard/admin/crops", label: "Manage crops", icon: Leaf },
    { href: "/dashboard/admin/batches", label: "All batches", icon: Sprout },
    { href: "/dashboard/admin/transactions", label: "Transactions", icon: Receipt },
  ] as const;
  return (
    <nav aria-label="Admin quick navigation" className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Management</h2>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} prefetch={false} className={outline}>
            <Icon className="size-4" aria-hidden="true" /> {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function StatsSkeleton() {
  return (
    <div role="status" aria-label="Loading admin dashboard" className="min-w-0 space-y-5">
      <span className="sr-only">Loading admin dashboard…</span>
      <div aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 xl:gap-4">
        {cards.map(({ field }) => <div key={field} className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />)}
      </div>
      <div aria-hidden="true" className="h-80 rounded-2xl bg-muted motion-safe:animate-pulse" />
    </div>
  );
}

export function AdminOverview() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return (
      <section className="space-y-4 rounded-2xl border bg-card p-6">
        <h1>Admin overview</h1>
        <p role="alert" className="text-muted-foreground">This dashboard is available to admin accounts only.</p>
      </section>
    );
  }

  const firstName = profile.name.trim().split(/\s+/)[0] || "there";

  return (
    <section aria-labelledby="admin-overview" className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{todayLabel}</p>
          <h1 id="admin-overview" className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">{greeting()}, {firstName}</h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">Platform users, harvest batches and payments at a glance.</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-primary/20 bg-secondary px-3.5 py-2 text-xs font-semibold text-primary">
          <ShieldCheck className="size-3.5" aria-hidden="true" /> Admin workspace
        </span>
      </header>
      <QuickNav />
      <StatsResults key={profile.email} />
    </section>
  );
}

function StatsResults() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ attempt: number; data?: AdminStats; error?: string } | null>(null);
  const current = state?.attempt === attempt ? state : null;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const token = await getAccessToken();
        const data = await getAdminStats(token, controller.signal);
        if (!controller.signal.aborted) setState({ attempt, data });
      } catch (reason) {
        if (!controller.signal.aborted) setState({ attempt, error: reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")
          ? "Unable to connect to the dashboard service. Please retry."
          : reason instanceof Error && reason.message ? reason.message : "Unable to load admin statistics. Please retry." });
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  if (!current) return <StatsSkeleton />;
  if (current.error) {
    return (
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
  }

  const data = current.data;
  if (!data) return null;
  const noData = data.totalUsers === 0 && data.totalOperators === 0 && data.totalBatches === 0;

  return (
    <>
      {noData && <EmptyState
        icon={UsersRound}
        title="No platform data yet"
        description="Registered users, operators and harvest batches will appear here as the platform grows."
        action={<Link href="/dashboard/admin/crops" prefetch={false} className={buttonVariants({ className: "min-h-11 gap-2 px-4" })}>
          <Leaf className="size-4" aria-hidden="true" /> Manage crops
        </Link>}
      />}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 xl:gap-4">
        {cards.map(({ field, label, icon: Icon, tone }) => (
          <div key={field} className="min-h-32 min-w-0 rounded-2xl border bg-card p-4 text-card-foreground motion-safe:transition-colors hover:border-primary/30 hover:bg-secondary/40 sm:p-5">
            <dt className="flex min-w-0 items-start justify-between gap-3 text-sm font-medium text-muted-foreground">
              <span className="min-w-0">{label}</span>
              <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
            </dt>
            <dd className="mt-4 break-words text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums text-foreground sm:text-3xl">
              {field === "totalValidRevenue" ? money.format(data[field]) : number.format(data[field])}
            </dd>
            {field === "pendingOperators" && data.pendingOperators > 0 && (
              <dd className="mt-2">
                <Link
                  href="/dashboard/admin/users?role=operator"
                  prefetch={false}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Review operators <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </dd>
            )}
          </div>
        ))}
      </dl>
      <RevenueChart
        data={data.monthlyRevenue}
        emptyDescription="Revenue from validated payments will appear here over the last six months."
      />
      <section aria-labelledby="admin-recent-title" className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="admin-recent-title" className="text-base font-semibold tracking-tight sm:text-lg">Jump to management</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Users, crops, batches and transactions</p>
          </div>
          <Link href="/dashboard/admin/users" prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-primary motion-safe:transition-colors hover:bg-secondary">
            Manage users <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <ul role="list" className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { href: "/dashboard/admin/crops", label: "Manage crops", description: "Add, edit and activate the crop catalogue.", icon: Leaf },
            { href: "/dashboard/admin/batches", label: "All batches", description: "Review every harvest batch with sold and total kg.", icon: Sprout },
            { href: "/dashboard/admin/transactions", label: "Transactions", description: "Track payments and total valid revenue.", icon: Receipt },
          ].map(({ href, label, description, icon: Icon }) => (
            <li key={href}>
              <Link href={href} prefetch={false} className="flex min-w-0 items-start gap-3 rounded-xl border border-transparent bg-background/60 p-4 motion-safe:transition-colors hover:border-primary/30 hover:bg-secondary/50">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-[18px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{label}</span>
                  <span className="mt-1 block break-words text-xs text-muted-foreground">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
