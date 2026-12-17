import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

export const ORDER_STATUSES = ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"] as const;
export const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending"] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export type PaymentStatus = typeof PAYMENT_STATUSES[number];

export const operatorOrdersQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d*$/, "Choose a positive whole page number.").transform(Number)
    .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / 50))).default(1),
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
});
export type OperatorOrdersQuery = z.infer<typeof operatorOrdersQuerySchema>;

const operatorOrdersSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string().regex(/^[0-9a-f]{24}$/i),
    buyerName: z.string(), batchTitle: z.string(), cropName: z.string(),
    quantityKg: z.number().int().positive(), totalAmount: z.number().nonnegative(),
    status: z.enum(ORDER_STATUSES), paymentStatus: z.enum(PAYMENT_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  })),
  meta: z.object({
    page: z.number().int().positive(), limit: z.number().int().min(1).max(50),
    total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(),
  }),
});
export type OperatorOrdersResult = z.infer<typeof operatorOrdersSchema>;

export function parseOperatorOrdersQuery(search: URLSearchParams) {
  return operatorOrdersQuerySchema.safeParse({
    page: search.get("page") ?? "1",
    status: search.get("status") || undefined,
    paymentStatus: search.get("paymentStatus") || undefined,
  });
}

export function serializeOperatorOrdersQuery(query: OperatorOrdersQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: "10" });
  if (query.status) params.set("status", query.status);
  if (query.paymentStatus) params.set("paymentStatus", query.paymentStatus);
  return params.toString();
}

export async function getOperatorOrders(query: OperatorOrdersQuery, token: string, signal: AbortSignal): Promise<OperatorOrdersResult> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl(`/api/orders/operator-orders?${serializeOperatorOrdersQuery(query)}`), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "This list is available to operator accounts only."
    : response.status === 400 ? "The order filters or page are invalid. Reset the filters and try again."
    : "Unable to load your orders. Please try again."));
  const result = operatorOrdersSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== query.page || result.data.meta.limit !== 10) {
    throw new Error("The order service returned an invalid response. Please retry.");
  }
  return result.data;
}
