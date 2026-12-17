import Image from "next/image";

export function AboutHero() {
  return <section aria-labelledby="about-heading" className="space-y-7 py-6 sm:space-y-9 sm:py-8">
    <div className="mx-auto max-w-3xl text-center">
      <h1 id="about-heading" className="text-balance text-4xl font-bold leading-[1.08] tracking-[-0.04em] text-primary sm:text-5xl lg:text-6xl">Rooted in Bangladesh. Grown for Everyone.</h1>
      <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">KrishiHaat connects buyers with local farmers through harvest pre-orders. Discover what’s growing, choose your quantity, and plan for seasonal produce.</p>
    </div>
    <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-primary/10 bg-secondary sm:aspect-[16/7]">
      <Image src="/images/hero-field.webp" alt="Green crop rows across a farm in the evening light" fill sizes="(min-width: 1280px) 1216px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)" loading="eager" fetchPriority="high" className="object-cover" />
    </div>
  </section>;
}
