import { HeroSection } from "@/components/home/HeroSection";
import { ImpactStatsStrip } from "@/components/home/ImpactStatsStrip";
import { LatestHarvests } from "@/components/home/LatestHarvests";
import { HowItWorks } from "@/components/home/HowItWorks";
import { SeasonalCropsSection } from "@/components/home/SeasonalCropsSection";
import { FarmVsMarketSection } from "@/components/home/FarmVsMarketSection";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";
import { AiAssistantPromo } from "@/components/home/AiAssistantPromo";

export default function Home() {
  return (
    <>
      <HeroSection />
      <ImpactStatsStrip />
      <LatestHarvests />
      <HowItWorks />
      <SeasonalCropsSection />
      <FarmVsMarketSection />
      <WhyChooseUs />
      <AiAssistantPromo />
    </>
  );
}
