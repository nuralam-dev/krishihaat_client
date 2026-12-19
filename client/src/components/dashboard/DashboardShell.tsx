"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "./DashboardGuard";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardSidebar } from "./DashboardSidebar";
import type { DashboardRole } from "./navigation";

function DashboardBrand({ collapsed = false }: { collapsed?: boolean }) {
  return <Link href="/" title={collapsed ? "KrishiHaat home" : undefined} className={`flex min-h-11 items-center gap-2.5 rounded-lg text-primary ${collapsed ? "justify-center" : ""}`}>
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Leaf className="size-5" aria-hidden="true" /></span>
    <span className={collapsed ? "sr-only" : "text-lg font-semibold tracking-tight"}>KrishiHaat</span>
  </Link>;
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { profile, refreshProfile } = useDashboard();
  const [collapsed, setCollapsed] = useState(false);
  const [mobilePath, setMobilePath] = useState<string | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const mobileOpen = mobilePath === pathname;
  const closeMobile = useCallback(() => {
    setMobilePath(null);
    mobileToggleRef.current?.focus();
  }, []);

  return <div className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[var(--dashboard-sidebar-width)_minmax(0,1fr)] motion-safe:lg:transition-[grid-template-columns] motion-safe:lg:duration-200"
    style={{ "--dashboard-sidebar-width": collapsed ? "76px" : "250px", "--background": "#F6F8F7", "--sidebar": "#FFFFFF", "--border": "#E2E8E5" } as CSSProperties}>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">Skip to content</a>
    <aside id="desktop-dashboard-navigation" className="sticky top-0 hidden h-dvh min-w-0 flex-col border-r bg-sidebar text-sidebar-foreground lg:flex">
      <div className={`flex min-h-18 shrink-0 items-center border-b ${collapsed ? "justify-center px-2" : "px-5"}`}><DashboardBrand collapsed={collapsed} /></div>
      <div className={`min-h-0 flex-1 overflow-y-auto py-6 ${collapsed ? "px-3" : "px-4"}`}>
        <DashboardSidebar role={profile.role} collapsed={collapsed} onNavigate={() => {}} />
      </div>
    </aside>
    <div className="min-w-0">
      <DashboardHeader collapsed={collapsed} onToggleSidebar={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen} onOpenMobile={() => setMobilePath(pathname)} mobileToggleRef={mobileToggleRef} />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[100rem] space-y-6 px-4 py-6 outline-none sm:p-6 xl:p-8">
        {profile.role === "operator" && !profile.isVerified && <div role="status" className="flex flex-col gap-4 rounded-2xl border border-accent/50 bg-accent/10 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground"><ShieldAlert className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Verification required</p>
            <p className="mt-1 text-sm text-muted-foreground">Your operator account is awaiting admin verification. Publishing harvests and other write actions stay locked until an admin verifies your account.</p>
          </div>
          <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={refreshProfile}>Refresh status</Button>
        </div>}
        {children}
      </main>
    </div>
    <MobileDashboardDrawer open={mobileOpen} role={profile.role} onClose={closeMobile} />
  </div>;
}

function MobileDashboardDrawer({ open, role, onClose }: { open: boolean; role: DashboardRole; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    if (desktop.matches) { onClose(); return; }
    const closeOnDesktop = (event: MediaQueryListEvent) => { if (event.matches) onClose(); };
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previousOverflow;
      dialog.close();
    };
  }, [open, onClose]);

  return <dialog ref={dialogRef} id="mobile-dashboard-navigation" aria-label="Dashboard navigation"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
    className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(20rem,calc(100%_-_3rem))] max-w-none border-0 border-r bg-sidebar p-0 text-sidebar-foreground shadow-sm backdrop:bg-black/40">
    <div className="flex h-full flex-col">
      <div className="flex min-h-18 shrink-0 items-center justify-between gap-3 border-b px-5">
        <DashboardBrand />
        <Button type="button" variant="ghost" size="icon" autoFocus className="size-11 shrink-0" aria-label="Close dashboard navigation" onClick={onClose}><X className="size-5" aria-hidden="true" /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6"><DashboardSidebar role={role} onNavigate={onClose} /></div>
    </div>
  </dialog>;
}
