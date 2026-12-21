import { z } from "zod";
import { harvestApiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage } from "@/lib/harvest-response";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/operator-orders";

const count = z.number().int().nonnegative();
const amount = z.number().nonnegative();
const batchOrdersSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string().min(1), buyerName: z.string(), buyerPhone: z.string(),
    deliveryDistrict: z.string(), deliveryAddress: z.string(),
    quantityKg: z.number().positive(), totalAmount: amount,
    status: z.enum(ORDER_STATUSES), paymentStatus: z.enum(PAYMENT_STATUSES),
  })),
  meta: z.object({
    page: z.number().int().positive(), limit: z.literal(10),
    total: count, totalPages: count,
  }),
  summary: z.object({
    totalOrders: count, totalKgSold: amount, availableKg: amount, totalRevenue: amount,
  }),
});
export type BatchOrdersResult = z.infer<typeof batchOrdersSchema>;

export async function getBatchOrders(batchId: string, page: number, token: string, signal: AbortSignal): Promise<BatchOrdersResult> {
  signal.throwIfAborted();
  const params = new URLSearchParams({ page: String(page), limit: "10" });
  // The authenticated endpoint authorizes ownership; never use public batch data as a fallback.
  const response = await fetch(harvestApiUrl(`/api/batches/${encodeURIComponent(batchId)}/orders?${params}`), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(harvestResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "You do not have permission to view orders for this batch."
    : response.status === 404 ? "This batch could not be found or is unavailable to your account."
    : "Unable to load batch orders. Please retry."));
  const result = batchOrdersSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== page) throw new Error("The order service returned an invalid response. Please retry.");
  return result.data;
}
