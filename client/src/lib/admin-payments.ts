import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";
import { PAYMENT_HISTORY_STATUSES } from "@/lib/operator-payments";

export type AdminPaymentStatus = (typeof PAYMENT_HISTORY_STATUSES)[number];

const adminPaymentsQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d*$/, "Choose a positive whole page number.").transform(Number)
    .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / 50))).default(1),
  status: z.enum(PAYMENT_HISTORY_STATUSES).optional(),
});
export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuerySchema>;

// Only the fields the spec transaction table shows: no valId, settlement or
// raw gateway internals.
const adminPaymentsSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    orderId: z.string().regex(/^[0-9a-f]{24}$/i),
    tranId: z.string().min(1),
    provider: z.enum(["sslcommerz", "stripe"]).optional(),
    cardType: z.string().optional(),
    buyerEmail: z.string().min(1),
    operatorEmail: z.string().min(1),
    cropName: z.string().min(1),
    amount: z.number().nonnegative(),
    currency: z.string().min(1),
    status: z.enum(PAYMENT_HISTORY_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  })),
  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().min(1).max(50),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
  totalValidRevenue: z.number().nonnegative(),
});
export type AdminPaymentsResult = z.infer<typeof adminPaymentsSchema>;

export function parseAdminPaymentsQuery(search: URLSearchParams) {
  return adminPaymentsQuerySchema.safeParse({
    page: search.get("page") ?? "1",
    status: search.get("status") || undefined,
  });
}

export function serializeAdminPaymentsQuery(query: AdminPaymentsQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: "10" });
  if (query.status) params.set("status", query.status);
  return params.toString();
}

export async function getAdminPayments(query: AdminPaymentsQuery, token: string, signal: AbortSignal): Promise<AdminPaymentsResult> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl(`/api/admin/payments?${serializeAdminPaymentsQuery(query)}`), {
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
      ? "Transactions are available to admin accounts only."
      : response.status === 400
        ? "The payment status or page is invalid. Reset the filter and try again."
        : "Unable to load transactions. Please try again."));
  const result = adminPaymentsSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== query.page || result.data.meta.limit !== 10) {
    throw new Error("The service returned an invalid transaction list. Please retry.");
  }
  return result.data;
}
