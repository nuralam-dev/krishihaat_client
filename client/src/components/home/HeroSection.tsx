import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { authLinks, publicLinks } from "@/components/shared/navigation";

type HeroSectionProps = {
  // Supply a licensed local Bangladesh farm photo and an accurate description.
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
      className="grid items-center gap-10 py-4 sm:gap-12 sm:py-8 lg:grid-cols-2 lg:gap-16 lg:py-12"
    >
      <div>
        <h1
          id="hero-heading"
          className="max-w-xl text-4xl leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl"
        >
          Fresh from the Farm,{" "}
          <span className="text-primary">Straight to Your Home</span>
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
          Get closer to the people who grow your food. Pre-order upcoming
          harvests from local farmers in Bangladesh and look forward to fresh,
          seasonal produce for your home.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href={harvestsLink.href}
            className={buttonVariants({
              className:
                "group min-h-12 gap-3 px-6 text-base motion-safe:transition-transform motion-safe:hover:-translate-y-0.5",
            })}
          >
            Explore Harvests
            <ArrowRight
              aria-hidden="true"
              className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
            />
          </Link>
          <Link
            href={registrationLink.href}
            className={buttonVariants({
              variant: "outline",
              className:
                "min-h-12 border-primary px-6 text-base text-primary hover:bg-secondary hover:text-secondary-foreground motion-safe:transition-transform motion-safe:hover:-translate-y-0.5",
            })}
          >
            Become an Operator
          </Link>
        </div>
      </div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-secondary lg:aspect-[5/6]">
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 1280px) 576px, (min-width: 1024px) calc((100vw - 128px) / 2), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
            loading="eager"
            fetchPriority="high"
            className="object-cover"
          />
        ) : (
          // Keep the space stable until a licensed local photograph is supplied.
          <div className="flex h-full items-center justify-center border-t-4 border-accent p-8 sm:p-12">
            <p className="max-w-xs text-center text-3xl font-medium leading-snug tracking-tight text-secondary-foreground sm:text-4xl">
              Local fields.
              <br />
              Fresh possibilities.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
