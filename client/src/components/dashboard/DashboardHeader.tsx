"use client";

import { useState, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "./DashboardGuard";
import { dashboardNavigation, isDashboardLinkActive } from "./navigation";

export function Avatar({ name, image }: { name: string; image?: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  const safeImage = Boolean(image) && (/^https?:\/\//i.test(image!) || (image!.startsWith("/") && !image!.startsWith("//")));
  return safeImage && failedSrc !== image ? (
    // Profile photos come from arbitrary origins; native images allow these without an origin allowlist.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image!} alt="" width={36} height={36} onError={() => setFailedSrc(image!)}
      className="size-9 shrink-0 rounded-full object-cover ring-2 ring-primary/15" />
  ) : (
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground ring-2 ring-primary/15">{initials}</span>
  );
}

export function DashboardHeader({ collapsed, onToggleSidebar, onOpenMobile, mobileOpen, mobileToggleRef }: {
  collapsed: boolean; onToggleSidebar: () => void; onOpenMobile: () => void;
  mobileOpen: boolean; mobileToggleRef: RefObject<HTMLButtonElement | null>;
}) {
  const pathname = usePathname();
  const { profile, logout, loggingOut, logoutError } = useDashboard();
  const configuration = dashboardNavigation[profile.role];
  const name = profile.name.trim() || "Your account";
  const activeLink = configuration.links.find(({ href }) => isDashboardLinkActive(pathname, href, configuration.overviewHref));
  type Crumb = { label: string; href?: string };
  const crumbs: Crumb[] = [{ label: "Home", href: "/" }];
  if (activeLink?.href === configuration.overviewHref) {
    crumbs.push({ label: configuration.label });
  } else {
    crumbs.push({ label: configuration.label, href: configuration.overviewHref });
    if (activeLink) crumbs.push({ label: activeLink.label });
  }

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
      <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
        <ol className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-muted-foreground">
          {crumbs.map((crumb, index) => <li key={crumb.label} className={index === crumbs.length - 1 ? "min-w-0 truncate font-medium text-foreground" : "shrink-0"}>
            {index > 0 && <ChevronRight className="mr-1.5 inline size-3 align-middle text-border" aria-hidden="true" />}
            {crumb.href
              ? <Link href={crumb.href} prefetch={false} className="hover:text-primary motion-safe:transition-colors">{crumb.label}</Link>
              : crumb.label}
          </li>)}
        </ol>
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2.5 sm:gap-3">
        <Avatar name={name} image={profile.image} />
        <div className="min-w-0 max-w-32 sm:max-w-52">
          <p className="truncate text-sm font-medium" title={name}>{name}</p>
          <p className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">{configuration.label}</p>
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
