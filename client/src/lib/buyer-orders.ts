import { z } from "zod";
import { harvestApiUrl } from "./harvest-api";
import { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus } from "./operator-orders";

const orderSchema = z.object({
  _id: z.string().min(1), batchId: z.string().min(1), image: z.string(),
  batchTitle: z.string(), cropName: z.string(), farmName: z.string(),
  quantityKg: z.number().positive(), pricePerKg: z.number().nonnegative(),
  deliveryCharge: z.number().nonnegative(), totalAmount: z.number().nonnegative(),
  harvestDate: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  createdAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  status: z.enum(ORDER_STATUSES), paymentStatus: z.enum(PAYMENT_STATUSES),
});
const responseSchema = z.object({
  success: z.literal(true), data: z.array(orderSchema),
  meta: z.object({ page: z.number().int().positive(), limit: z.number().int().min(1).max(50),
    total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }),
});
export type BuyerOrder = z.infer<typeof orderSchema>;
export type BuyerOrdersResult = z.infer<typeof responseSchema>;

export async function getBuyerOrders(page: number, status: OrderStatus | "", token: string, signal: AbortSignal, limit = 10): Promise<BuyerOrdersResult> {
  signal.throwIfAborted();
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set("status", status);
  const response = await fetch(harvestApiUrl(`/api/orders/my-orders?${params}`), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error(response.status === 401 ? "Your access token was rejected. Retry or log in again."
    : response.status === 403 ? "My Orders is available to buyer accounts only."
    : "Unable to load your orders. Please retry.");
  const result = responseSchema.safeParse(await response.json());
  if (!result.success || result.data.meta.page !== page) throw new Error("The order service returned an invalid response. Please retry.");
  return result.data;
}
