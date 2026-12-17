"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Leaf, Menu, X } from "lucide-react";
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
        <div role="status" aria-live="polite" className="flex min-h-11 min-w-48 items-center gap-2 text-sm text-muted-foreground">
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
          <div className="flex min-h-11 min-w-0 items-center gap-2">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">{initials}</span>
            <span title={name} className="max-w-40 truncate text-sm font-medium lg:max-w-24">{name}</span>
          </div>
          <Link
            href="/dashboard" prefetch={false} aria-current={pathname === "/dashboard" || pathname.startsWith("/dashboard/") ? "page" : undefined}
            onClick={closeMenu} className={buttonVariants({ variant: "outline", className: "min-h-11 flex-1 px-4 lg:flex-none" })}
          >Dashboard</Link>
          <Button type="button" variant="outline" disabled={isLoggingOut} onClick={handleLogout} className="min-h-11 flex-1 px-4 lg:flex-none">Logout</Button>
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
        className={buttonVariants({ variant: href === "/register" ? "default" : "outline", className: "min-h-11 flex-1 px-4 lg:flex-none" })}
      >{label}</Link>
    ));
  }

  // Reset the mobile disclosure whenever the route changes.
  return <NavbarContent key={pathname} pathname={pathname} accountControls={accountControls} />;
}

function NavbarContent({ pathname, accountControls }: { pathname: string; accountControls: (closeMenu: () => void) => ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  function isActive(href: string) {
    return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  }

  return (
    <header
      className="border-b bg-background"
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
      <div className="container flex flex-wrap items-center gap-x-6 gap-y-4 py-4">
        <Link
          href="/"
          onClick={() => setIsOpen(false)}
          className="mr-auto inline-flex min-h-11 items-center gap-2 text-xl font-semibold tracking-tight text-primary lg:mr-0"
        >
          <Leaf className="size-6 shrink-0" aria-hidden="true" />
          KrishiHaat
        </Link>
        <Button
          ref={toggleRef}
          type="button"
          variant="outline"
          size="icon"
          className="size-11 lg:hidden"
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
          className={`${isOpen ? "flex" : "hidden"} w-full flex-col gap-4 lg:flex lg:w-auto lg:flex-1 lg:flex-row lg:items-center lg:justify-between`}
        >
          <ul className="flex flex-col gap-1 lg:flex-row lg:items-center">
            {publicLinks.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  onClick={() => setIsOpen(false)}
                  className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-secondary hover:text-secondary-foreground ${isActive(href) ? "bg-secondary text-secondary-foreground" : "text-foreground"}`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2 border-t pt-4 lg:max-w-sm lg:justify-end lg:border-0 lg:pt-0">
            {accountControls(() => setIsOpen(false))}
          </div>
        </nav>
      </div>
    </header>
  );
}
