"use client";

import type { RefObject } from "react";
import { usePathname } from "next/navigation";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "./DashboardGuard";
import { dashboardNavigation, isDashboardLinkActive } from "./navigation";

export function DashboardHeader({ collapsed, onToggleSidebar, onOpenMobile, mobileOpen, mobileToggleRef }: {
  collapsed: boolean; onToggleSidebar: () => void; onOpenMobile: () => void;
  mobileOpen: boolean; mobileToggleRef: RefObject<HTMLButtonElement | null>;
}) {
  const pathname = usePathname();
  const { profile, logout, loggingOut, logoutError } = useDashboard();
  const configuration = dashboardNavigation[profile.role];
  const name = profile.name.trim() || "Your account";
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  const activeLink = configuration.links.find(({ href }) => isDashboardLinkActive(pathname, href, configuration.overviewHref));

  return <header className="sticky top-0 z-30 border-b bg-card/95 text-card-foreground backdrop-blur-sm">
    <div className="mx-auto flex min-h-18 max-w-[100rem] items-center gap-3 px-4 sm:gap-4 sm:px-6 xl:px-8">
      <Button ref={mobileToggleRef} type="button" variant="ghost" size="icon" className="size-11 shrink-0 lg:hidden"
        aria-label="Open dashboard navigation" aria-expanded={mobileOpen} aria-controls="mobile-dashboard-navigation" aria-haspopup="dialog" onClick={onOpenMobile}>
        <Menu className="size-5" aria-hidden="true" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="hidden size-11 shrink-0 lg:inline-flex"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} aria-controls="desktop-dashboard-navigation" onClick={onToggleSidebar}>
        {collapsed ? <PanelLeftOpen className="size-5" aria-hidden="true" /> : <PanelLeftClose className="size-5" aria-hidden="true" />}
      </Button>
      <div className="hidden min-w-0 md:block">
        <p className="truncate text-sm font-semibold">{activeLink?.label || "Dashboard"}</p>
        <p className="text-xs text-muted-foreground">{configuration.label} workspace</p>
      </div>
      <div className="ml-auto flex min-w-0 items-center gap-2.5 sm:gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/10 bg-secondary text-xs font-semibold text-primary">{initials}</span>
        <div className="min-w-0 max-w-32 sm:max-w-52">
          <p className="truncate text-sm font-medium" title={name}>{name}</p>
          <p className="text-xs text-muted-foreground">{configuration.label}</p>
        </div>
        <span aria-hidden="true" className="mx-1 hidden h-7 w-px bg-border sm:block" />
        <Button type="button" variant="ghost" disabled={loggingOut} onClick={logout} aria-label={loggingOut ? "Logging out…" : "Logout"} className="min-h-11 shrink-0 gap-2 px-3">
          <LogOut className="size-4" aria-hidden="true" /><span className="hidden sm:inline">{loggingOut ? "Logging out…" : "Logout"}</span>
        </Button>
      </div>
    </div>
    {logoutError && <p role="alert" className="mx-auto max-w-[100rem] px-4 pb-3 text-sm text-destructive sm:px-6 xl:px-8">{logoutError}</p>}
  </header>;
}
