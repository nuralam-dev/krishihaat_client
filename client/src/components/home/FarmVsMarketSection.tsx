import { BadgeCheck, Check, Store, X } from "lucide-react";
import { SectionReveal } from "./SectionReveal";

const traditionalMarket = [
  "3–4 middlemen add markup at every hop",
  "Price set by intermediaries after the harvest",
  "Harvest date unknown — often days old stock",
  "Handled repeatedly before it reaches you",
];

const krishiHaatDirect = [
  "Straight from a verified farmer group",
  "Fair price agreed before the harvest begins",
  "Verified origin, district and harvest date",
  "Pre-ordered, so it is picked for you",
];

export function FarmVsMarketSection() {
  return (
    <section aria-labelledby="farm-vs-market-heading" className="bg-background py-10 sm:py-12 lg:py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="farm-vs-market-heading" className="text-balance text-3xl font-bold tracking-tight text-primary sm:text-4xl">
          The Same Harvest, A Fairer Journey
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Compare how produce reaches you — and who earns along the way.
        </p>
      </div>

      <div className="relative mt-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2 lg:gap-8">
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 z-10 hidden size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-primary/20 bg-background text-xs font-bold tracking-wide text-primary lg:flex"
        >
          VS
        </span>

        <SectionReveal className="h-full">
          <article className="flex h-full min-w-0 flex-col rounded-3xl border border-primary/10 bg-card p-6 sm:p-8">
            <header className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground"
              >
                <Store className="size-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  The usual way
                </p>
                <h3 className="text-lg font-semibold leading-snug tracking-tight text-muted-foreground sm:text-xl">
                  Traditional Market
                </h3>
              </div>
            </header>
            <ul role="list" className="mt-6 space-y-4">
              {traditionalMarket.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  >
                    <X className="size-3" strokeWidth={2.5} />
                  </span>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item}</p>
                </li>
              ))}
            </ul>
          </article>
        </SectionReveal>

        <SectionReveal delay={0.08} className="h-full">
          <article className="flex h-full min-w-0 flex-col rounded-3xl border border-primary/40 bg-secondary p-6 sm:p-8">
            <header className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"
              >
                <BadgeCheck className="size-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary/80">
                  The KrishiHaat way
                </p>
                <h3 className="text-lg font-semibold leading-snug tracking-tight text-primary sm:text-xl">
                  KrishiHaat Direct
                </h3>
              </div>
            </header>
            <ul role="list" className="mt-6 space-y-4">
              {krishiHaatDirect.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-primary">{item}</p>
                </li>
              ))}
            </ul>
          </article>
        </SectionReveal>
      </div>
    </section>
  );
}
