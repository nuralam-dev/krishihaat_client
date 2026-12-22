import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SectionReveal } from "./SectionReveal";

const samplePrompts = [
  "Best mango under BDT 130/kg",
  "Fresh rice in Dhaka",
  "When is lychee season?",
];

export function AiAssistantPromo() {
  return (
    <section aria-labelledby="ai-assistant-heading" className="bg-background py-10 sm:py-12 lg:py-14">
      <SectionReveal>
        <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-12">
          <span
            aria-hidden="true"
            className="absolute -right-20 -top-20 size-56 rounded-full bg-primary-foreground/10"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-24 -left-16 size-64 rounded-full bg-primary-foreground/5"
          />

          <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/25 bg-primary-foreground/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]">
              <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={2} />
              Powered by Google Gemini
            </span>
            <h2
              id="ai-assistant-heading"
              className="mt-4 text-balance text-3xl font-bold tracking-tight sm:text-4xl"
            >
              Ask the Harvest Assistant
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
              Describe what you’re craving in English or Bangla — the AI assistant
              matches it with open harvests, live prices and harvest dates from
              real listings.
            </p>

            <ul role="list" className="mt-6 flex flex-wrap justify-center gap-2.5">
              {samplePrompts.map((prompt) => (
                <li key={prompt}>
                  <Link
                    href="/harvest-assistant"
                    className="inline-flex rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-foreground/20 motion-safe:transition-colors motion-safe:duration-200"
                  >
                    {prompt}
                  </Link>
                </li>
              ))}
            </ul>

            <Link
              href="/harvest-assistant"
              className={buttonVariants({
                className:
                  "group mt-7 min-h-12 gap-2 rounded-full bg-primary-foreground px-7 text-sm text-primary hover:bg-primary-foreground/90 motion-safe:transition-colors motion-reduce:transition-none",
              })}
            >
              Ask Harvest Assistant
              <ArrowRight
                aria-hidden="true"
                className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
      </SectionReveal>
    </section>
  );
}
