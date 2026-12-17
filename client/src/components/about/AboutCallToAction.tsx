import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function AboutCallToAction() {
  return <section aria-labelledby="about-cta-heading" className="mb-6 mt-8 grid overflow-hidden rounded-3xl border border-primary/10 bg-secondary/50 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:mt-10">
    <div className="min-w-0 p-6 sm:p-8 lg:p-10">
      <h2 id="about-cta-heading" className="text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">Find your next harvest.</h2>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">Explore seasonal produce, or join KrishiHaat as a farm operator and share what’s growing.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Link href="/harvest-batches" className={buttonVariants({ className: "min-h-12 gap-2 rounded-full px-6 motion-reduce:transition-none" })}>Explore Harvests<ArrowRight aria-hidden="true" className="size-4" /></Link>
        <Link href="/register?role=operator" className={buttonVariants({ variant: "outline", className: "min-h-12 rounded-full border-primary/25 bg-transparent px-6 motion-reduce:transition-none" })}>Become an Operator</Link>
      </div>
    </div>
    <div className="relative aspect-[16/9] min-w-0 bg-secondary md:aspect-auto md:min-h-64">
      <Image src="/images/hero-seedling.webp" alt="Hands holding soil and a young green seedling" fill sizes="(min-width: 1280px) 507px, (min-width: 768px) 42vw, (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)" className="object-cover" />
    </div>
  </section>;
}
