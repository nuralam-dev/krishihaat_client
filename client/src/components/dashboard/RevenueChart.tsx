"use client";

import { Banknote } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "./EmptyState";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const compactMoney = new Intl.NumberFormat("en-BD", { notation: "compact", maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat("en-BD", { month: "short", year: "2-digit", timeZone: "Asia/Dhaka" });
const monthLabel = (value: string) => month.format(new Date(`${value}-01T00:00:00+06:00`));

export type MonthlyRevenueEntry = { month: string; revenue: number };

/** Shared six-month BDT revenue bar chart for the operator and admin overviews. */
export function RevenueChart({
  data,
  title = "Monthly revenue",
  description = "Last six months · BDT · Asia/Dhaka",
  emptyDescription = "Revenue from delivered orders will appear here over the last six months.",
}: {
  data: readonly MonthlyRevenueEntry[];
  title?: string;
  description?: string;
  emptyDescription?: string;
}) {
  const months = [...data].sort((a, b) => a.month.localeCompare(b.month));
  const allZero = months.every((entry) => entry.revenue === 0);
  return (
    <section aria-labelledby="monthly-revenue-title" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
      <div>
        <h2 id="monthly-revenue-title" className="text-base font-semibold tracking-tight sm:text-lg">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      {allZero
        ? <EmptyState icon={Banknote} title="No revenue recorded" description={emptyDescription} className="border-0 bg-transparent py-8" />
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
