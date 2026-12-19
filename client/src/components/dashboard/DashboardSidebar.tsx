"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { dashboardNavigation, isDashboardLinkActive, type DashboardRole } from "./navigation";

export function DashboardSidebar({ role, onNavigate, collapsed = false }: { role: DashboardRole; onNavigate: () => void; collapsed?: boolean }) {
  const pathname = usePathname();
  const configuration = dashboardNavigation[role];

  return (
    <nav aria-label={`${configuration.label} dashboard`} className="flex min-h-full flex-col gap-5">
      <p className={collapsed ? "sr-only" : "px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"}>{configuration.label} workspace</p>
      <ul className="space-y-1">
        {configuration.links.map(({ href, label, icon: Icon }) => {
          const active = isDashboardLinkActive(pathname, href, configuration.overviewHref);
          return (
            <li key={href}>
              <Link
                href={href} prefetch={false} onClick={onNavigate} aria-current={active ? "page" : undefined}
                title={collapsed ? label : undefined}
                className={`relative flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium motion-safe:transition-colors motion-safe:duration-150 ${collapsed ? "justify-center px-2" : ""} ${active ? "border-primary/15 bg-secondary font-semibold text-primary" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {active && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-primary" />}
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                <span className={collapsed ? "sr-only" : "truncate"}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto border-t pt-4">
        <Link href="/harvest-batches" onClick={onNavigate} title={collapsed ? "Browse harvest batches" : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-primary motion-safe:transition-colors ${collapsed ? "justify-center px-2" : ""}`}>
          <Search className="size-[18px] shrink-0" aria-hidden="true" /><span className={collapsed ? "sr-only" : "flex-1"}>Browse harvest batches</span>
          {!collapsed && <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />}
        </Link>
      </div>
    </nav>
  );
}
