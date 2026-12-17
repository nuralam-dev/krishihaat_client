import type { Metadata } from "next";
import { AboutHero } from "@/components/about/AboutHero";
import { AboutStory } from "@/components/about/AboutStory";
import { AboutValues } from "@/components/about/AboutValues";
import { AboutCallToAction } from "@/components/about/AboutCallToAction";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about KrishiHaat, a harvest pre-order marketplace connecting buyers with local farmers in Bangladesh.",
};

export default function AboutPage() {
  return <div className="min-w-0">
    <AboutHero />
    <AboutStory />
    <AboutValues />
    <AboutCallToAction />
  </div>;
}
