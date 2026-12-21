import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sprout } from "lucide-react";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for does not exist on KrishiHaat.",
};

const primaryAction = buttonVariants({ className: "min-h-12 gap-2 rounded-full px-6" });
const secondaryAction = buttonVariants({
  variant: "outline",
  className: "min-h-12 gap-2 rounded-full border-primary/30 bg-transparent px-6 text-primary hover:border-primary/60 hover:bg-secondary hover:text-primary motion-reduce:transition-none",
});

// Root not-found: handles unknown URLs and `notFound()` from any route
// (including missing harvest details). The root layout has no site chrome, so
// the shared Navbar and Footer are rendered here exactly once.
export default function NotFound() {
  return (
    <>
      <Suspense fallback={<div className="h-16 border-b" />}>
        <Navbar />
      </Suspense>
      <main
        id="main-content"
        tabIndex={-1}
        className="container flex min-w-0 flex-1 flex-col items-center justify-center py-10 outline-none sm:py-14"
      >
        <section
          aria-labelledby="not-found-title"
          className="w-full max-w-3xl overflow-hidden rounded-3xl border border-primary/10 bg-card text-card-foreground shadow-sm"
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-secondary sm:aspect-[2/1]">
            <Image
              src="/images/hero-seedling.webp"
              alt="Hands holding soil around a young green seedling"
              fill
              sizes="(min-width: 768px) 768px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="space-y-5 px-5 py-7 text-center sm:px-8 sm:py-9">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-secondary text-primary" aria-hidden="true">
              <Sprout className="size-5" strokeWidth={1.75} />
            </span>
            <h1 id="not-found-title" className="space-y-2">
              <span className="block text-[clamp(3.5rem,14vw,6.5rem)] font-bold leading-[0.9] tracking-[-0.05em] text-primary">
                404
              </span>
              <span className="block text-2xl font-semibold tracking-tight sm:text-3xl">This field is empty</span>
            </h1>
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              We couldn&rsquo;t find that page. The harvest may have been sold,
              moved or never planted. Try heading back home or browsing the
              harvests that are available right now.
            </p>
            <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link href="/" className={primaryAction}>
                Back to Home
              </Link>
              <Link href="/harvest-batches" className={secondaryAction}>
                Browse Harvests
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
