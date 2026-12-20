import { getBuyerOrders, type BuyerOrder } from "./buyer-orders";

// The API exposes no aggregate statistics endpoint for buyers, so the
// overview summarises the buyer's own order history from real records.
const PAGE_SIZE = 50;
// Safety valve: summarising more than 5,000 orders client-side would mean
// hundreds of sequential requests, so the overview refuses instead of
// showing partial figures.
const MAX_PAGES = 100;

export type BuyerOverviewData = {
  totalOrders: number;
  activeOrders: number;
  totalKg: number;
  totalSpent: number;
  recentOrders: BuyerOrder[];
};

export async function getBuyerOverview(
  token: string,
  signal: AbortSignal,
): Promise<BuyerOverviewData> {
  signal.throwIfAborted();
  const first = await getBuyerOrders(1, "", token, signal, PAGE_SIZE);
  if (first.meta.totalPages > MAX_PAGES) {
    throw new Error(
      "Your account has too many orders to summarise here (over 5,000). Open My Orders to browse the full list.",
    );
  }
  const orders = [...first.data];
  for (let page = 2; page <= first.meta.totalPages; page += 1) {
    const next = await getBuyerOrders(page, "", token, signal, PAGE_SIZE);
    orders.push(...next.data);
  }
  let activeOrders = 0;
  let totalKg = 0;
  let totalSpent = 0;
  for (const order of orders) {
    if (order.status === "confirmed" || order.status === "dispatched") activeOrders += 1;
    totalKg += order.quantityKg;
    totalSpent += order.totalAmount;
  }
  return {
    totalOrders: first.meta.total,
    activeOrders,
    totalKg: Math.round(totalKg * 100) / 100,
    totalSpent: Math.round(totalSpent * 100) / 100,
    // Orders arrive newest first, so the first five are the most recent.
    recentOrders: orders.slice(0, 5),
  };
}
