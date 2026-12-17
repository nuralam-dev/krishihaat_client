import { BadgeCheck, Sprout, Tag, Truck } from "lucide-react";

const benefits = [
  {
    title: "Verified Farm Operators",
    description: "Know who is behind your harvest with verified farm operators.",
    icon: BadgeCheck,
  },
  {
    title: "Transparent Pricing",
    description: "See harvest prices clearly before deciding what to pre-order.",
    icon: Tag,
  },
  {
    title: "Fresh Seasonal Harvests",
    description: "Choose produce grown in step with the local harvest season.",
    icon: Sprout,
  },
  {
    title: "Direct Farm-to-Home Delivery",
    description: "Bring the harvest closer with delivery from local farms to your door.",
    icon: Truck,
  },
];

export function WhyChooseUs() {
  return (
    <section
      aria-labelledby="why-choose-us-heading"
      className="my-4 rounded-3xl bg-secondary px-6 py-12 sm:my-8 sm:px-10 sm:py-16 lg:px-12"
    >
      <div className="max-w-2xl">
        <h2 id="why-choose-us-heading">Why Choose KrishiHaat</h2>
        <p className="mt-4 text-muted-foreground">
          A closer connection to your food and the people who grow it.
        </p>
      </div>
      <ul role="list" className="mt-8 grid gap-x-10 gap-y-8 sm:mt-10 sm:grid-cols-2 lg:gap-x-16 lg:gap-y-10">
        {benefits.map(({ title, description, icon: Icon }) => (
          <li
            key={title}
            className="group flex items-start gap-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1"
          >
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-background text-primary group-hover:bg-accent group-hover:text-accent-foreground motion-safe:transition-colors motion-safe:duration-200">
              <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg leading-snug sm:text-lg">{title}</h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
