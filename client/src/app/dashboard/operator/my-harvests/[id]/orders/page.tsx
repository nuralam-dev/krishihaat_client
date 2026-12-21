import { BatchOrders } from "@/components/dashboard/BatchOrders";

export default async function BatchOrdersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BatchOrders batchId={id} />;
}
