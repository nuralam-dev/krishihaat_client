import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Leaf } from "lucide-react";
import { authLinks, publicLinks } from "./navigation";

const getStartedLinks = [...authLinks, { href: `${authLinks[1].href}?role=operator`, label: "Become an Operator" }];
const linkClassName = "inline-flex min-h-11 items-center rounded-sm text-sm text-[#B8CABB] underline-offset-4 hover:text-[#FAF9F6] hover:underline focus-visible:outline-[#FAF9F6] motion-safe:transition-colors";

async function CopyrightYear() {
  await connection();
  return new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date());
}

export function Footer() {
  return (
    <footer className="bg-[#17382A] text-[#FAF9F6]">
      <div className="container py-10 sm:py-12 lg:py-14">
        <div className="grid gap-8 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.8fr_1fr_1fr] lg:gap-16">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm text-xl font-bold tracking-[-0.04em] text-[#FAF9F6] hover:text-[#D5E7D6] focus-visible:outline-[#FAF9F6] motion-safe:transition-colors"
            >
              <Leaf className="size-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              KrishiHaat
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#B8CABB]">
              An agricultural marketplace connecting people with harvests and
              helping farming communities grow.
            </p>
          </div>
          <nav aria-label="Footer navigation">
            <h2 className="text-sm font-semibold tracking-wide text-[#FAF9F6]">Explore</h2>
            <ul className="mt-3 space-y-1">
              {publicLinks.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className={linkClassName}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Get started">
            <h2 className="text-sm font-semibold tracking-wide text-[#FAF9F6]">Get Started</h2>
            <ul className="mt-3 space-y-1">
              {getStartedLinks.map(({ href, label }) => (
                <li key={`${href}-${label}`}>
                  <Link
                    href={href}
                    className={linkClassName}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="mt-8 border-t border-[#B8CABB]/20 pt-5 text-xs text-[#B8CABB] sm:mt-10 sm:text-sm">
          &copy; <Suspense fallback={null}><CopyrightYear /></Suspense>{" "}KrishiHaat. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
