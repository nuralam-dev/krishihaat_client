import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

// Payment attempts use these values, distinct from order payment statuses.
export const PAYMENT_HISTORY_STATUSES = ["VALID", "FAILED", "CANCELLED"] as const;
export type PaymentHistoryStatus = typeof PAYMENT_HISTORY_STATUSES[number];

const operatorPaymentsQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d*$/, "Choose a positive whole page number.").transform(Number)
    .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / 50))).default(1),
  status: z.enum(PAYMENT_HISTORY_STATUSES).optional(),
});
export type OperatorPaymentsQuery = z.infer<typeof operatorPaymentsQuerySchema>;

const operatorPaymentsSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    orderId: z.string().regex(/^[0-9a-f]{24}$/i),
    tranId: z.string().min(1), cropName: z.string(), buyerEmail: z.string(),
    amount: z.number().nonnegative(), currency: z.string().min(1),
    status: z.enum(PAYMENT_HISTORY_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  })),
  meta: z.object({
    page: z.number().int().positive(), limit: z.number().int().min(1).max(50),
    total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(),
  }),
});
export type OperatorPaymentsResult = z.infer<typeof operatorPaymentsSchema>;

export function parseOperatorPaymentsQuery(search: URLSearchParams) {
  return operatorPaymentsQuerySchema.safeParse({
    page: search.get("page") ?? "1",
    status: search.get("status") || undefined,
  });
}

export function serializeOperatorPaymentsQuery(query: OperatorPaymentsQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: "10" });
  if (query.status) params.set("status", query.status);
  return params.toString();
}

export async function getOperatorPayments(query: OperatorPaymentsQuery, token: string, signal: AbortSignal): Promise<OperatorPaymentsResult> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl(`/api/payments/operator-payments?${serializeOperatorPaymentsQuery(query)}`), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "Payment history is available to operator accounts only."
    : response.status === 400 ? "The payment status or page is invalid. Reset the filter and try again."
    : "Unable to load payment history. Please try again."));
  const result = operatorPaymentsSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== query.page || result.data.meta.limit !== 10) {
    throw new Error("The payment service returned an invalid response. Please retry.");
  }
  return result.data;
}
