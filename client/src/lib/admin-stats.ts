import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

const count = z.number().int().nonnegative();

// Mirrors GET /api/admin/stats in the server admin module.
const adminStatsSchema = z.object({
  success: z.literal(true),
  data: z.object({
    totalUsers: count,
    totalOperators: count,
    pendingOperators: count,
    totalBatches: count,
    totalValidRevenue: z.number().nonnegative(),
    monthlyRevenue: z.array(z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      revenue: z.number().nonnegative(),
    })).length(6).refine((months) => new Set(months.map((entry) => entry.month)).size === 6),
  }),
});

export type AdminStats = z.infer<typeof adminStatsSchema>["data"];

export async function getAdminStats(token: string, signal: AbortSignal): Promise<AdminStats> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl("/api/admin/stats"), {
    method: "GET",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiResponseMessage(body) || (response.status === 401
    ? "Your session expired. Log in again."
    : response.status === 403
      ? "Admin statistics are available to admin accounts only."
      : "Unable to load admin statistics. Please try again."));
  const result = adminStatsSchema.safeParse(body);
  if (!result.success) throw new Error("The service returned an invalid dashboard response. Please retry.");
  return result.data.data;
}
