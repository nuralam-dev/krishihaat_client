import type { Metadata } from "next";
import { HarvestAssistant } from "@/components/assistant/HarvestAssistant";

export const metadata: Metadata = {
  title: "Harvest Assistant",
  description: "Ask KrishiHaat about produce, districts, prices and harvest dates in English or Bangla.",
};

export default function HarvestAssistantPage() {
  return <HarvestAssistant />;
}
