import { CreditCard, PackageCheck, Search, ShoppingBasket } from "lucide-react";

const steps = [
  {
    title: "Explore Harvests",
    description: "Browse upcoming harvests from local farmers and discover what’s in season.",
    icon: Search,
  },
  {
    title: "Place Your Pre-order",
    description: "Choose your quantity and reserve your share of the harvest.",
    icon: ShoppingBasket,
  },
  {
    title: "Pay Securely",
    description: "Review your order and complete payment at checkout.",
    icon: CreditCard,
  },
  {
    title: "Receive Fresh Produce",
    description: "Receive seasonal produce delivered from the farm to your home.",
    icon: PackageCheck,
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="bg-background py-10 sm:py-12 lg:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="how-it-works-heading" className="text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">From Farm to Your Table.</h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Your next harvest, from discovery to delivery in four simple steps.
        </p>
      </div>
      <ol role="list" className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {steps.map(({ title, description, icon: Icon }, index) => (
          <li
            key={title}
            className="relative flex h-full min-w-0 flex-col items-center rounded-3xl border border-primary/10 bg-card p-6 text-center hover:border-primary/25 motion-safe:transition-[border-color,transform] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
          >
            {index < steps.length - 1 && <span aria-hidden="true" className="absolute left-full top-13 hidden h-px w-6 bg-primary/20 lg:block" />}
            <span className="mb-4 flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary" aria-hidden="true">
              Step {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="text-lg font-semibold leading-snug tracking-tight text-primary sm:text-lg">{title}</h3>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
