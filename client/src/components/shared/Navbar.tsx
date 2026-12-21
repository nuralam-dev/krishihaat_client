"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LayoutDashboard, Leaf, LogOut, Menu, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { authLinks, publicLinks } from "./navigation";
import { signOut, useSession } from "@/lib/auth-client";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending, error: sessionError, refetch } = useSession();
  const logoutInFlight = useRef(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    if (logoutInFlight.current) return;
    logoutInFlight.current = true;
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      const result = await signOut();
      if (result.error) {
        setLogoutError("Unable to log out. Please try again.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setLogoutError("Unable to connect. Please try logging out again.");
    } finally {
      logoutInFlight.current = false;
      setIsLoggingOut(false);
    }
  }

  function accountControls(closeMenu: () => void) {
    if (isPending || isLoggingOut) {
      return (
        <div role="status" aria-live="polite" className="flex min-h-11 min-w-44 items-center gap-2 text-sm text-muted-foreground">
          <span aria-hidden="true" className="size-8 rounded-full bg-muted motion-safe:animate-pulse" />
          {isLoggingOut ? "Logging out…" : "Loading account…"}
        </div>
      );
    }

    if (session?.user) {
      const name = session.user.name.trim() || "Your account";
      const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
      return (
        <>
          <AccountMenu name={name} initials={initials} image={session.user.image} pathname={pathname} closeMenu={closeMenu} onLogout={handleLogout} isLoggingOut={isLoggingOut} />
          {logoutError && <p role="alert" className="w-full text-sm text-destructive">{logoutError}</p>}
        </>
      );
    }

    if (sessionError) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm text-muted-foreground">Unable to load account.</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { void refetch().catch(() => {}); }}>Retry</Button>
        </div>
      );
    }

    return authLinks.map(({ href, label }) => (
      <Link
        key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={closeMenu}
        className={buttonVariants({ variant: href === "/register" ? "default" : "outline", className: "min-h-11 flex-1 rounded-full border-primary/20 px-5 text-sm motion-reduce:transition-none lg:flex-none" })}
      >{label}</Link>
    ));
  }

  // Reset the mobile disclosure whenever the route changes.
  return <NavbarContent key={pathname} pathname={pathname} accountControls={accountControls} />;
}

function AccountMenu({ name, initials, image, pathname, closeMenu, onLogout, isLoggingOut }: {
  name: string; initials: string; image?: string | null; pathname: string; closeMenu: () => void;
  onLogout: () => Promise<void>; isLoggingOut: boolean;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeImage = Boolean(image) && (/^https?:\/\//i.test(image!) || (image!.startsWith("/") && !image!.startsWith("//")));
  const showImage = safeImage && failedSrc !== image;
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !detailsRef.current?.contains(event.target) && detailsRef.current) detailsRef.current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return <details ref={detailsRef} className="group/account relative w-full lg:w-auto"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
    onKeyDown={(event) => {
      if (event.key === "Escape" && detailsRef.current?.open) {
        event.preventDefault();
        event.stopPropagation();
        detailsRef.current.open = false;
        summaryRef.current?.focus();
      }
    }}>
    <summary ref={summaryRef} aria-label={`Account menu for ${name}`} className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 rounded-full border border-primary/15 bg-background px-2.5 py-1.5 text-sm hover:border-primary/30 hover:bg-secondary/40 motion-safe:transition-colors [&::-webkit-details-marker]:hidden">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-xs font-semibold text-primary">
        {showImage
          // Profile photos come from arbitrary origins; native images allow these without an origin allowlist.
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={image!} alt="" width={32} height={32} onError={() => setFailedSrc(image!)} className="size-full object-cover" />
          : initials}
      </span>
      <span title={name} className="max-w-48 flex-1 truncate text-left font-medium lg:max-w-28">{name}</span>
      <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open/account:rotate-180 motion-safe:transition-transform" />
    </summary>
    <div className="mt-2 space-y-1 rounded-xl border border-border/70 bg-card p-1.5 text-card-foreground lg:absolute lg:right-0 lg:z-50 lg:min-w-52 lg:shadow-sm">
      <Link href="/dashboard" prefetch={false} aria-current={pathname === "/dashboard" || pathname.startsWith("/dashboard/") ? "page" : undefined}
        onClick={() => { if (detailsRef.current) detailsRef.current.open = false; closeMenu(); }}
        className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium hover:bg-secondary hover:text-primary motion-safe:transition-colors">
        <LayoutDashboard className="size-4" aria-hidden="true" />Dashboard
      </Link>
      <Button type="button" variant="ghost" disabled={isLoggingOut} onClick={onLogout} className="min-h-11 w-full justify-start gap-2.5 rounded-lg px-3 text-sm motion-reduce:transition-none">
        <LogOut className="size-4" aria-hidden="true" />Logout
      </Button>
    </div>
  </details>;
}

function NavbarContent({ pathname, accountControls }: { pathname: string; accountControls: (closeMenu: () => void) => ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  function isActive(href: string) {
    return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  }

  return (
    <header
      className="sticky top-0 z-40 border-b border-primary/10 bg-background/95 backdrop-blur-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          setIsOpen(false);
          toggleRef.current?.focus();
        }
      }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <div className="container flex min-h-16 flex-wrap items-center gap-x-6 lg:gap-x-8">
        <Link
          href="/"
          onClick={() => setIsOpen(false)}
          className="mr-auto inline-flex h-16 shrink-0 items-center gap-2 text-xl font-bold tracking-[-0.04em] text-primary lg:mr-0"
        >
          <Leaf className="size-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          KrishiHaat
        </Link>
        <Button
          ref={toggleRef}
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 rounded-xl motion-reduce:transition-none lg:hidden"
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isOpen}
          aria-controls="public-navigation"
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
        <nav
          id="public-navigation"
          aria-label="Main navigation"
          className={`${isOpen ? "flex" : "hidden"} max-h-[calc(100dvh-4.5rem)] w-full flex-col gap-4 overflow-y-auto overscroll-contain border-t border-primary/10 pb-5 pt-3 lg:flex lg:max-h-none lg:w-auto lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:overflow-visible lg:border-0 lg:py-0`}
        >
          <ul className="flex flex-col gap-1 lg:mx-auto lg:flex-row lg:items-center xl:gap-2">
            {publicLinks.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  onClick={() => setIsOpen(false)}
                  className={`relative flex min-h-11 items-center rounded-xl px-3 text-sm font-medium hover:bg-secondary/60 hover:text-primary motion-safe:transition-colors ${isActive(href) ? "bg-secondary text-primary after:absolute after:inset-x-3 after:bottom-0 after:hidden after:h-0.5 after:rounded-full after:bg-primary lg:bg-transparent lg:after:block" : "text-muted-foreground"}`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border/60 pt-4 lg:max-w-xs lg:justify-end lg:border-0 lg:pt-0">
            {accountControls(() => setIsOpen(false))}
          </div>
        </nav>
      </div>
    </header>
  );
}
