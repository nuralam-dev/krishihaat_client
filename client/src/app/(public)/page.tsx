import { HeroSection } from "@/components/home/HeroSection";
import { LatestHarvests } from "@/components/home/LatestHarvests";
import { HowItWorks } from "@/components/home/HowItWorks";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";

export default function Home() {
  return (
    <>
      <HeroSection />
      <LatestHarvests />
      <HowItWorks />
      <WhyChooseUs />
    </>
  );
}
