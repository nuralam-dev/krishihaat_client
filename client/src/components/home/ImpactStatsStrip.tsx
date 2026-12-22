import { Ban, MapPin, ShieldCheck, Sprout } from "lucide-react";
import { SectionReveal } from "./SectionReveal";

const stats = [
  {
    value: "25+",
    label: "Verified Farmer Groups",
    description: "Every operator approved before publishing.",
    icon: ShieldCheck,
  },
  {
    value: "12",
    label: "Seasonal Crops",
    description: "Curated across six farm categories.",
    icon: Sprout,
  },
  {
    value: "64",
    label: "Traceable Districts",
    description: "Origin tracked from field to doorstep.",
    icon: MapPin,
  },
  {
    value: "0",
    label: "Middlemen in the Chain",
    description: "You order straight from the farm group.",
    icon: Ban,
  },
];

export function ImpactStatsStrip() {
  return (
    <section aria-labelledby="impact-stats-heading" className="bg-background py-6 sm:py-8">
      <h2 id="impact-stats-heading" className="sr-only">
        KrishiHaat at a glance
      </h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {stats.map(({ value, label, description, icon: Icon }, index) => (
          <SectionReveal key={label} delay={index * 0.07} className="h-full">
            <figure className="flex h-full min-w-0 flex-col items-center rounded-3xl border border-primary/10 bg-card px-4 py-6 text-center sm:px-6">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
              >
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <p className="mt-3 text-2xl font-bold tracking-tight text-primary tabular-nums sm:text-3xl">
                {value}
              </p>
              <figcaption className="mt-1 text-sm font-semibold leading-snug text-primary">
                {label}
              </figcaption>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                {description}
              </p>
            </figure>
          </SectionReveal>
        ))}
      </div>
    </section>
  );
}
