import { HeroSection } from "@/components/home/HeroSection";
import { HowItWorks } from "@/components/home/HowItWorks";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";

export default function Home() {
  return (
    <>
      <HeroSection />
      {/* Latest Harvests: reserved for a future implementation. */}
      <HowItWorks />
      <WhyChooseUs />
    </>
  );
}
