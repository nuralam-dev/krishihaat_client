import { Eye, Handshake, Sprout, Wheat } from "lucide-react";

const values = [
  { title: "Freshness", icon: Sprout, description: "Discover crops in season and pre-order from upcoming harvests." },
  { title: "Fair Opportunities", icon: Handshake, description: "Give local farm operators a place to share their produce and connect with buyers." },
  { title: "Trust & Transparency", icon: Eye, description: "Review harvest information, quantities and pricing before placing an order." },
  { title: "Local Agriculture", icon: Wheat, description: "Keep Bangladesh’s farms and seasonal produce at the heart of the marketplace." },
];

export function AboutValues() {
  return <section aria-labelledby="about-values-heading" className="py-8 lg:py-10">
    <h2 id="about-values-heading" className="text-center text-3xl font-bold tracking-tight text-primary sm:text-4xl">What we grow together.</h2>
    <ul role="list" className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
      {values.map(({ title, icon: Icon, description }) => <li key={title} className="flex h-full min-w-0 flex-col rounded-3xl border border-primary/10 bg-card p-6 hover:border-primary/25 motion-safe:transition-colors">
        <span className="mb-5 flex size-12 items-center justify-center rounded-full bg-secondary text-primary"><Icon aria-hidden="true" className="size-6" strokeWidth={1.75} /></span>
        <h3 className="text-lg font-semibold leading-snug tracking-tight text-primary">{title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
      </li>)}
    </ul>
  </section>;
}
