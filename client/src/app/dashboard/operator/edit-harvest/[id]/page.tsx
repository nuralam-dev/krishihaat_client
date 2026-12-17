import { EditHarvest } from "@/components/dashboard/EditHarvest";

export default async function EditHarvestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditHarvest batchId={id} />;
}
