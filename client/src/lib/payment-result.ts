import { z } from "zod";
import { harvestApiUrl } from "./harvest-api";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./operator-orders";

export const orderIdSchema = z.string().regex(/^[0-9a-f]{24}$/i);
const paymentResultSchema = z.object({
  success: z.literal(true),
  data: z.object({
    orderId: orderIdSchema, batchId: orderIdSchema,
    batchTitle: z.string(), cropName: z.string(), image: z.string(),
    quantityKg: z.number().positive(), totalAmount: z.number().nonnegative(), currency: z.literal("BDT"),
    tranId: z.string().nullable(), provider: z.enum(["stripe", "sslcommerz"]).nullable(),
    orderStatus: z.enum(ORDER_STATUSES), paymentStatus: z.enum(PAYMENT_STATUSES),
    outcome: z.enum(["settled", "failed", "cancelled", "pending", "refund_pending", "manual_review"]),
    createdAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  }),
});
export type PersistedPaymentResult = z.infer<typeof paymentResultSchema>["data"];
export class PaymentResultError extends Error {
  constructor(message: string, public readonly status?: number) { super(message); this.name = "PaymentResultError"; }
}
export async function getPaymentResult(orderId: string, token: string, signal: AbortSignal): Promise<PersistedPaymentResult> {
  if (!orderIdSchema.safeParse(orderId).success) throw new PaymentResultError("Invalid order ID.");
  signal.throwIfAborted();
  const response = await fetch(harvestApiUrl(`/api/payments/result/${encodeURIComponent(orderId)}`), {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new PaymentResultError(response.status === 401 ? "Your access token was rejected. Retry verification or log in again."
    : response.status === 403 ? "You do not have permission to view this payment result. Only the buyer who owns the order can access it."
    : response.status === 404 ? "No payment result was found for this order. Check My Orders for your saved order."
    : "Unable to retrieve your payment result. Please retry.", response.status);
  const result = paymentResultSchema.safeParse(await response.json().catch(() => null));
  if (!result.success || result.data.data.orderId !== orderId) throw new PaymentResultError("The payment result could not be verified. Please retry.");
  return result.data.data;
}
