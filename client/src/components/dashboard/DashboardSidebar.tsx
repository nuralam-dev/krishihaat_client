"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard } from "lucide-react";
import { dashboardNavigation, type DashboardRole } from "./navigation";

export function DashboardSidebar({ role, onNavigate }: { role: DashboardRole; onNavigate: () => void }) {
  const pathname = usePathname();
  const configuration = dashboardNavigation[role];

  return (
    <nav aria-label={`${configuration.label} dashboard`} className="space-y-4">
      <p className="px-3 text-sm font-semibold text-muted-foreground">{configuration.label} workspace</p>
      <ul className="space-y-2">
        {configuration.links.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href} prefetch={false} onClick={onNavigate} aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary hover:text-secondary-foreground ${active ? "bg-secondary text-secondary-foreground" : "text-foreground"}`}
              >
                <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/harvest-batches" onClick={onNavigate} className="flex min-h-11 items-center rounded-lg px-3 text-sm text-primary underline underline-offset-4">Browse harvest batches</Link>
    </nav>
  );
}
