import Link from "next/link";
import { Leaf } from "lucide-react";
import { authLinks, publicLinks } from "./navigation";

export function Footer() {
  return (
    <footer className="border-t bg-muted">
      <div className="container py-8 sm:py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 text-xl font-semibold tracking-tight text-primary"
            >
              <Leaf className="size-6 shrink-0" aria-hidden="true" />
              KrishiHaat
            </Link>
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              An agricultural marketplace connecting people with harvests and
              helping farming communities grow.
            </p>
          </div>
          <nav aria-label="Footer navigation">
            <h2 className="text-base">Explore</h2>
            <ul className="mt-3 space-y-1">
              {publicLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Account navigation">
            <h2 className="text-base">Account</h2>
            <ul className="mt-3 space-y-1">
              {authLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
          &copy; KrishiHaat. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
