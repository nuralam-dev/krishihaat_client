import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/operator-orders";

const count = z.number().int().nonnegative();
const operatorDashboardSchema = z.object({
  success: z.literal(true),
  data: z.object({
    totalHarvests: count, activeHarvests: count,
    totalKgSold: z.number().nonnegative(),
    totalOrders: count, pendingOrders: count, deliveredOrders: count,
    totalRevenue: z.number().nonnegative(),
    monthlyRevenue: z.array(z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      revenue: z.number().nonnegative(),
    })).length(6).refine((months) => new Set(months.map((entry) => entry.month)).size === 6),
    recentOrders: z.array(z.object({
      _id: z.string().regex(/^[0-9a-f]{24}$/i),
      batchTitle: z.string(), cropName: z.string(),
      buyerName: z.string(), buyerEmail: z.string(),
      quantityKg: z.number().int().positive(), totalAmount: z.number().nonnegative(),
      status: z.enum(ORDER_STATUSES), paymentStatus: z.enum(PAYMENT_STATUSES),
      createdAt: z.iso.datetime({ offset: true }),
    })).max(5),
  }),
});
export type OperatorDashboardData = z.infer<typeof operatorDashboardSchema>["data"];

export async function getOperatorDashboard(token: string, signal: AbortSignal): Promise<OperatorDashboardData> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl("/api/dashboard/operator"), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "This dashboard is available to operator accounts only."
    : "Unable to load your dashboard. Please retry."));
  const result = operatorDashboardSchema.safeParse(body);
  if (!result.success) throw new Error("The dashboard service returned an invalid response. Please retry.");
  return result.data.data;
}
