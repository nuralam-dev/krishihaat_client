"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "./DashboardGuard";
import { DashboardSidebar } from "./DashboardSidebar";
import { dashboardNavigation } from "./navigation";

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <DashboardShellContent key={pathname}>{children}</DashboardShellContent>;
}

function DashboardShellContent({ children }: { children: ReactNode }) {
  const { profile, logout, loggingOut, logoutError, refreshProfile } = useDashboard();
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const name = profile.name.trim() || "Your account";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  const configuration = dashboardNavigation[profile.role];

  return (
    <div className="flex min-h-dvh flex-col" onKeyDown={(event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">Skip to content</a>
      <header className="border-b bg-card text-card-foreground">
        <div className="container flex flex-wrap items-center gap-3 py-4 sm:gap-5">
          <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2 text-xl font-semibold text-primary">
            <Leaf className="size-6" aria-hidden="true" />KrishiHaat
          </Link>
          <Button
            ref={toggleRef} type="button" variant="outline" size="icon" className="size-11 lg:hidden"
            aria-label={menuOpen ? "Close dashboard navigation" : "Open dashboard navigation"}
            aria-expanded={menuOpen} aria-controls="dashboard-navigation" onClick={() => setMenuOpen((previous) => !previous)}
          >{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</Button>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">{initials}</span>
            <div className="min-w-0 flex-1 sm:max-w-52">
              <p className="truncate text-sm font-medium" title={name}>{name}</p>
              <p className="text-xs text-muted-foreground">{configuration.label}</p>
            </div>
            <Button type="button" variant="outline" disabled={loggingOut} onClick={logout} className="min-h-11 px-4">{loggingOut ? "Logging out…" : "Logout"}</Button>
          </div>
          {logoutError && <p role="alert" className="w-full text-sm text-destructive">{logoutError}</p>}
        </div>
      </header>
      <div className="container grid flex-1 items-start lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside id="dashboard-navigation" className={`${menuOpen ? "block" : "hidden"} border-b py-6 lg:sticky lg:top-0 lg:block lg:min-h-[calc(100dvh-6rem)] lg:border-r lg:border-b-0 lg:pr-5`}>
          <DashboardSidebar role={profile.role} onNavigate={() => setMenuOpen(false)} />
        </aside>
        <main id="main-content" tabIndex={-1} className="min-w-0 space-y-6 py-6 sm:py-8 lg:pl-8">
          {profile.role === "operator" && !profile.isVerified && (
            <div role="status" className="rounded-xl border border-accent bg-accent/10 p-4">
              <p className="font-medium">Admin verification required</p>
              <p className="mt-1 text-sm">Your operator account is not verified. An admin must verify your account.</p>
              <Button type="button" variant="outline" onClick={refreshProfile} className="mt-3 min-h-11">Refresh verification status</Button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
