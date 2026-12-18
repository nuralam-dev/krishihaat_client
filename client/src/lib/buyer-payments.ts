import { z } from "zod";
import { harvestApiUrl } from "./harvest-api";
import { harvestResponseMessage } from "./harvest-response";
import { PAYMENT_HISTORY_STATUSES, serializeOperatorPaymentsQuery, type OperatorPaymentsQuery } from "./operator-payments";

const buyerPaymentsSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    orderId: z.string().min(1), batchId: z.string().min(1),
    tranId: z.string().min(1), cropName: z.string(),
    amount: z.number().nonnegative(), currency: z.string().min(1),
    cardType: z.string().nullish(), status: z.enum(PAYMENT_HISTORY_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  })),
  meta: z.object({
    page: z.number().int().positive(), limit: z.literal(10),
    total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(),
  }),
});
export type BuyerPaymentsResult = z.infer<typeof buyerPaymentsSchema>;

export async function getBuyerPayments(query: OperatorPaymentsQuery, token: string, signal: AbortSignal): Promise<BuyerPaymentsResult> {
  signal.throwIfAborted();
  const response = await fetch(harvestApiUrl(`/api/payments/my-payments?${serializeOperatorPaymentsQuery(query)}`), {
    method: "GET", headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(harvestResponseMessage(body) || (response.status === 401 ? "Your session expired. Log in again."
    : response.status === 403 ? "Payment history is available to buyer accounts only."
    : response.status === 400 ? "The payment status or page is invalid. Reset the filter and try again."
    : "Unable to load payment history. Please try again."));
  const result = buyerPaymentsSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== query.page) {
    throw new Error("The payment service returned an invalid response. Please retry.");
  }
  return result.data;
}
