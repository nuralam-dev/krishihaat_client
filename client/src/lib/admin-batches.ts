import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

// Same order as batchStatuses in the server batch module.
export const ADMIN_BATCH_STATUSES = ["open", "dispatched", "delivered", "cancelled"] as const;
export type AdminBatchStatus = typeof ADMIN_BATCH_STATUSES[number];

const adminBatchesQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d*$/, "Choose a positive whole page number.").transform(Number)
    .pipe(z.number().int().max(Math.floor(Number.MAX_SAFE_INTEGER / 50))).default(1),
  status: z.enum(ADMIN_BATCH_STATUSES).optional(),
});
export type AdminBatchesQuery = z.infer<typeof adminBatchesQuerySchema>;

const adminBatchesSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string().regex(/^[0-9a-f]{24}$/i),
    title: z.string().min(1),
    cropName: z.string().min(1),
    category: z.string().min(1),
    image: z.string().min(1),
    district: z.string().min(1),
    harvestDate: z.iso.datetime({ offset: true }),
    totalKg: z.number().nonnegative(),
    availableKg: z.number().nonnegative(),
    soldKg: z.number().nonnegative(),
    pricePerKg: z.number().nonnegative(),
    operatorName: z.string(),
    operatorEmail: z.string(),
    farmName: z.string(),
    status: z.enum(ADMIN_BATCH_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  })),
  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().min(1).max(50),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});
export type AdminBatchesResult = z.infer<typeof adminBatchesSchema>;

export function parseAdminBatchesQuery(search: URLSearchParams) {
  return adminBatchesQuerySchema.safeParse({
    page: search.get("page") ?? "1",
    status: search.get("status") || undefined,
  });
}

export function serializeAdminBatchesQuery(query: AdminBatchesQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: "10" });
  if (query.status) params.set("status", query.status);
  return params.toString();
}

export async function getAdminBatches(query: AdminBatchesQuery, token: string, signal: AbortSignal): Promise<AdminBatchesResult> {
  signal.throwIfAborted();
  const response = await fetch(apiUrl(`/api/admin/batches?${serializeAdminBatchesQuery(query)}`), {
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
      ? "The batch registry is available to admin accounts only."
      : response.status === 400
        ? "The batch status or page is invalid. Reset the filter and try again."
        : "Unable to load batches. Please try again."));
  const result = adminBatchesSchema.safeParse(body);
  if (!result.success || result.data.meta.page !== query.page || result.data.meta.limit !== 10) {
    throw new Error("The service returned an invalid batch list. Please retry.");
  }
  return result.data;
}
