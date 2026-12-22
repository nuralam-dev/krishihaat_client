import Link from "next/link";
import { ArrowRight, CalendarDays, Cherry, Droplets, Fish, Leaf, Milk, Wheat } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { serializeBatchQuery, type BatchQuery } from "@/lib/batch-query";
import { SectionReveal } from "./SectionReveal";

type SeasonalCrop = {
  name: string;
  badge: string;
  season: string;
  description: string;
  icon: LucideIcon;
  query: { search?: string; category?: BatchQuery["category"] };
};

function harvestsHref({ search = "", category = "" }: SeasonalCrop["query"]): string {
  const query: BatchQuery = {
    search,
    category,
    district: "",
    sort: "",
    page: 1,
  };
  return `/harvest-batches?${serializeBatchQuery(query)}`;
}

const seasonalCrops: SeasonalCrop[] = [
  {
    name: "Himsagar Mango",
    badge: "Fruit",
    season: "May – July",
    description: "Fibre-less and honey-sweet — the king of Bangladeshi summer fruit.",
    icon: Leaf,
    query: { search: "Mango" },
  },
  {
    name: "Dinajpur Lychee",
    badge: "Fruit",
    season: "May – June",
    description: "Small, juicy lychees that ripen fast in Dinajpur’s orchards.",
    icon: Cherry,
    query: { category: "Fruit" },
  },
  {
    name: "Chinigura Rice",
    badge: "Rice & Grain",
    season: "November – February",
    description: "Aromatic short-grain rice, freshly milled after the aman harvest.",
    icon: Wheat,
    query: { category: "Rice & Grain" },
  },
  {
    name: "Sundarbans Honey",
    badge: "Honey & Dairy",
    season: "December – March",
    description: "Raw mangrove honey gathered by licensed collectors of the Sundarbans.",
    icon: Droplets,
    query: { search: "Honey" },
  },
  {
    name: "Padma Hilsa",
    badge: "Fish",
    season: "August – October",
    description: "River-run ilish from the Padma, chilled within hours of the catch.",
    icon: Fish,
    query: { search: "Hilsa" },
  },
  {
    name: "Bogura Curd",
    badge: "Honey & Dairy",
    season: "Year-round",
    description: "Creamy Bogura doi, set the traditional way and packed fresh.",
    icon: Milk,
    query: { category: "Honey & Dairy" },
  },
];

export function SeasonalCropsSection() {
  return (
    <section aria-labelledby="seasonal-crops-heading" className="bg-background py-10 sm:py-12 lg:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="seasonal-crops-heading" className="text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          What’s in Season
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Six favourites from the Bangladeshi harvest calendar — tap one to browse
          open pre-orders.
        </p>
      </div>
      <ul role="list" className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {seasonalCrops.map(({ name, badge, season, description, icon: Icon, query }, index) => (
          <li key={name} className="h-full min-w-0">
            <SectionReveal delay={(index % 3) * 0.06} className="h-full">
              <Link
                href={harvestsHref(query)}
                className="group flex h-full min-w-0 flex-col rounded-3xl border border-primary/10 bg-card p-6 hover:border-primary/25 motion-safe:transition-[border-color,transform] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary"
                  >
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <span className="rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-[11px] font-semibold tracking-[0.06em] text-primary">
                    {badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug tracking-tight text-primary">
                  {name}
                </h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm">
                  <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
                  {season}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
                  View harvests
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                    strokeWidth={2}
                  />
                </span>
              </Link>
            </SectionReveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
