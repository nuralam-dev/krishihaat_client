import { CreditCard, PackageCheck, Search, ShoppingBasket } from "lucide-react";

const steps = [
  {
    title: "Explore Harvests",
    description: "Browse upcoming harvests from local farmers and find what is in season.",
    icon: Search,
  },
  {
    title: "Choose Quantity & Pre-order",
    description: "Select the amount you need and reserve your share of the harvest.",
    icon: ShoppingBasket,
  },
  {
    title: "Pay Securely",
    description: "Review your order and complete your payment at checkout.",
    icon: CreditCard,
  },
  {
    title: "Receive Fresh Produce",
    description: "Look forward to seasonal produce delivered from the farm to your home.",
    icon: PackageCheck,
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="py-12 sm:py-16 lg:py-20">
      <div className="max-w-2xl">
        <h2 id="how-it-works-heading">How It Works</h2>
        <p className="mt-4 text-muted-foreground">
          Your next harvest, from discovery to delivery in four simple steps.
        </p>
      </div>
      <ol role="list" className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ title, description, icon: Icon }, index) => (
          <li
            key={title}
            className="rounded-2xl bg-card p-6 hover:bg-secondary motion-safe:transition motion-safe:duration-200 motion-safe:hover:-translate-y-1"
          >
            <div className="mb-6 flex items-center justify-between gap-4">
              <Icon className="size-6 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-medium text-muted-foreground" aria-hidden="true">
                Step {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <h3 className="text-lg leading-snug sm:text-lg">{title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
