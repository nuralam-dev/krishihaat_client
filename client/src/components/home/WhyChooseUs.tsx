import Image from "next/image";
import { Handshake, ShieldCheck, Sprout, Wallet } from "lucide-react";

const benefits = [
  {
    title: "Fresh from the Farm",
    description: "Choose seasonal produce from local farms and upcoming harvests.",
    icon: Sprout,
  },
  {
    title: "Support Local Farmers",
    description: "Pre-order from local farmers and support their upcoming harvests.",
    icon: Handshake,
  },
  {
    title: "Transparent Pricing",
    description: "See harvest prices clearly before deciding what to pre-order.",
    icon: Wallet,
  },
  {
    title: "Verified Farm Operators",
    description: "Know who is behind your harvest with verified farm operators.",
    icon: ShieldCheck,
  },
];

export function WhyChooseUs() {
  return (
    <section
      aria-labelledby="why-choose-us-heading"
      className="grid items-center gap-8 bg-background py-10 sm:gap-10 sm:py-12 lg:grid-cols-2 lg:gap-12 lg:py-14"
    >
      <div className="relative aspect-[4/3] min-w-0 overflow-hidden rounded-3xl border border-primary/10 bg-secondary sm:aspect-[16/10] lg:aspect-[6/5]">
        <Image
          src="/images/hero-farm.webp"
          alt="Farmer holding a basket of fresh vegetables in a green field"
          fill
          sizes="(min-width: 1280px) 584px, (min-width: 1024px) calc((100vw - 112px) / 2), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
          className="object-cover object-top"
        />
      </div>
      <div className="min-w-0">
        <h2 id="why-choose-us-heading" className="text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">Why Choose KrishiHaat?</h2>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          A closer connection to your food and the people who grow it.
        </p>
      <ul role="list" className="mt-6">
        {benefits.map(({ title, description, icon: Icon }) => (
          <li
            key={title}
            className="group flex items-start gap-4 border-b border-primary/10 py-4 first:pt-0 last:border-0 last:pb-0"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary group-hover:bg-primary/15 motion-safe:transition-colors motion-safe:duration-200">
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-snug tracking-tight text-primary sm:text-lg">{title}</h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}
