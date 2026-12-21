import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { authLinks, publicLinks } from "@/components/shared/navigation";

type HeroSectionProps = {
  // An optional custom produce photo retains the existing image override.
  image?: {
    src: StaticImageData;
    alt: string;
  };
};

export function HeroSection({ image }: HeroSectionProps) {
  const harvestsLink = publicLinks[1];
  const registrationLink = authLinks[1];

  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto grid w-full max-w-7xl items-center gap-8 bg-background py-7 sm:gap-10 sm:py-10 lg:grid-cols-2 lg:py-12"
    >
      <div className="min-w-0">
        <h1
          id="hero-heading"
          className="max-w-xl text-balance text-[2.5rem] font-bold leading-[1.04] tracking-[-0.045em] text-primary sm:text-[3.5rem] lg:text-[3.25rem] xl:text-[3.75rem]"
        >
          Fresh from the Farm,{" "}
          <span>Straight to Your Home</span>
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
          Get closer to the people who grow your food. Pre-order upcoming
          harvests from local farmers in Bangladesh and look forward to fresh,
          seasonal produce for your home.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href={harvestsLink.href}
            className={buttonVariants({
              className:
                "group min-h-12 gap-2.5 rounded-full px-6 text-sm motion-safe:transition-colors motion-reduce:transition-none",
            })}
          >
            Explore Harvests
            <ArrowRight
              aria-hidden="true"
              className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            />
          </Link>
          <Link
            href={`${registrationLink.href}?role=operator`}
            className={buttonVariants({
              variant: "outline",
              className:
                "min-h-12 rounded-full border-primary/30 bg-transparent px-6 text-sm text-primary hover:border-primary/60 hover:bg-secondary hover:text-secondary-foreground motion-safe:transition-colors motion-reduce:transition-none",
            })}
          >
            Become an Operator
          </Link>
        </div>
      </div>
      <div className="relative isolate mx-auto aspect-[6/5] w-full min-w-0 max-w-[38rem]">
        <div className="absolute right-0 top-0 h-[62%] w-[68%] overflow-hidden rounded-3xl bg-secondary sm:rounded-[2rem]">
          <Image
            src="/images/hero-field.webp"
            alt="Green agricultural fields"
            fill
            sizes="(min-width: 1280px) 400px, (min-width: 1024px) 34vw, (min-width: 640px) 415px, 68vw"
            className="object-cover"
          />
        </div>
        <div className="absolute bottom-[4%] left-[2%] z-10 h-[88%] w-[61%] overflow-hidden rounded-3xl border-4 border-background bg-secondary shadow-sm sm:rounded-[2rem]">
          <Image
            src={image?.src ?? "/images/hero-produce.webp"}
            alt={image?.alt ?? "Fresh seasonal farm produce"}
            fill
            sizes="(min-width: 1280px) 360px, (min-width: 1024px) 31vw, (min-width: 640px) 375px, 61vw"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
        </div>
        <div className="absolute bottom-0 right-0 z-20 h-[43%] w-[44%] overflow-hidden rounded-3xl border-4 border-background bg-secondary shadow-sm">
          <Image
            src="/images/hero-seedling.webp"
            alt="Young seedling growing in soil"
            fill
            sizes="(min-width: 1280px) 260px, (min-width: 1024px) 22vw, (min-width: 640px) 270px, 44vw"
            className="object-cover"
          />
        </div>
      </div>
    </section>
  );
}
