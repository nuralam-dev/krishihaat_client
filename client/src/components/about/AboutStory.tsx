import Image from "next/image";

export function AboutStory() {
  return <section aria-labelledby="about-story-heading" className="grid items-center gap-8 py-8 sm:gap-10 lg:grid-cols-2 lg:gap-12 lg:py-10">
    <div className="relative aspect-[4/3] min-w-0 overflow-hidden rounded-3xl border border-primary/10 bg-secondary lg:aspect-[6/5]">
      <Image src="/images/hero-farm.webp" alt="Farmer holding a basket of fresh vegetables in a green field" fill sizes="(min-width: 1280px) 584px, (min-width: 1024px) calc((100vw - 112px) / 2), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)" className="object-cover object-top" />
    </div>
    <div className="min-w-0">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-primary">Our story &amp; mission</p>
      <h2 id="about-story-heading" className="max-w-lg text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">A closer connection to the harvest.</h2>
      <div className="mt-5 max-w-lg space-y-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
        <p>Bangladesh’s farms grow with the seasons. KrishiHaat brings upcoming harvests into a shared marketplace, helping buyers discover local produce and the people who grow it.</p>
        <p>Buyers can explore harvest batches, review quantities and prices, and place a pre-order. Farm operators can share their harvests and manage batches and orders in one workspace.</p>
        <p className="border-l-2 border-primary/25 pl-4 text-primary">Our mission is to make seasonal food easier to discover and pre-order, while giving local farmers a place to connect with buyers.</p>
      </div>
    </div>
  </section>;
}
