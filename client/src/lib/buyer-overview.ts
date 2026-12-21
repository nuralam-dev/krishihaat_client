import { z } from "zod";
import { harvestApiUrl as apiUrl } from "./harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "./harvest-response";
import { getBuyerOrders, type BuyerOrder } from "./buyer-orders";

const count = z.number().int().nonnegative();
const buyerDashboardSchema = z.object({
  success: z.literal(true),
  data: z.object({
    totalOrders: count,
    activeOrders: count,
    totalKgPurchased: z.number().nonnegative(),
    totalSpent: z.number().nonnegative(),
  }),
});
export type BuyerDashboardData = z.infer<typeof buyerDashboardSchema>["data"];
export type BuyerOverviewData = BuyerDashboardData & { recentOrders: BuyerOrder[] };

async function getDashboardStats(token: string, signal: AbortSignal): Promise<BuyerDashboardData> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl("/api/dashboard/buyer"), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "This dashboard is available to buyer accounts only."
    : "Unable to load your dashboard. Please retry."));
  const result = buyerDashboardSchema.safeParse(body);
  if (!result.success) throw new Error("The dashboard service returned an invalid response. Please retry.");
  return result.data.data;
}

export async function getBuyerOverview(
  token: string,
  signal: AbortSignal,
): Promise<BuyerOverviewData> {
  // KPIs come from the authenticated dashboard endpoint; the recent-orders
  // list is the buyer's newest page of real order snapshots.
  const [stats, recent] = await Promise.all([
    getDashboardStats(token, signal),
    getBuyerOrders(1, "", token, signal, 5),
  ]);
  return { ...stats, recentOrders: recent.data };
}
