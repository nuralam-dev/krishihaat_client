"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, Menu, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { authLinks, publicLinks } from "./navigation";

export function Navbar() {
  const pathname = usePathname();

  // Reset the mobile disclosure whenever the route changes.
  return <NavbarContent key={pathname} pathname={pathname} />;
}

function NavbarContent({ pathname }: { pathname: string }) {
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
          <div className="flex flex-wrap gap-2 border-t pt-4 lg:border-0 lg:pt-0">
            {authLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                onClick={() => setIsOpen(false)}
                className={buttonVariants({
                  variant: href === "/register" ? "default" : "outline",
                  className: "min-h-11 flex-1 px-4 lg:flex-none",
                })}
              >
                {label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
