import "server-only";

import { z } from "zod";
import { ApiError, fetchApi } from "@/lib/api";
import { serializeBatchQuery, type BatchQuery } from "@/lib/batch-query";
import type { Batch, BatchDetails } from "@/types/batch";

const batchSchema = z.object({
  _id: z.string().min(1),
  title: z.string().min(1),
  cropName: z.string().min(1),
  category: z.string().min(1),
  image: z.string().nullable().transform((image) => {
    if (!image) return image;

    try {
      const url = new URL(image);
      if (
        url.protocol === "https:"
        && url.hostname === "placehold.co"
        && !url.port
        && !url.username
        && !url.password
        && url.pathname === "/600x400"
      ) {
        url.pathname = "/600x400/png";
        return url.toString();
      }
    } catch {
      // Local image paths are handled by BatchCard.
    }

    return image;
  }),
  district: z.string().min(1),
  harvestDate: z.union([z.iso.date(), z.iso.datetime({ offset: true })]),
  pricePerKg: z.number().nonnegative(),
  availableKg: z.number().nonnegative(),
  minOrderKg: z.number().positive(),
  status: z.string().min(1),
  farmName: z.string().min(1),
}) satisfies z.ZodType<Batch>;

const batchDetailsSchema = z.object({
  success: z.literal(true),
  data: batchSchema.extend({
    description: z.string(),
    deliveryCharge: z.number().nonnegative(),
    farmerName: z.string().optional(),
  }).nullable(),
});

export async function getBatch(id: string): Promise<BatchDetails | null> {
  try {
    const response = await fetchApi(`/api/batches/${encodeURIComponent(id)}`, batchDetailsSchema);
    return response.data;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 400 || error.status === 404)) return null;
    throw error;
  }
}

const latestBatchesSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.array(batchSchema),
});

const batchesResponseSchema = latestBatchesSchema.extend({
  meta: z.object({
    page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export async function getBatches(query: BatchQuery) {
  const response = await fetchApi(`/api/batches?${serializeBatchQuery(query)}&limit=9`, batchesResponseSchema);
  return { ...response, fetchedAt: Date.now() };
}

export async function getLatestBatches(): Promise<{ data: Batch[]; fetchedAt: number }> {
  const response = await fetchApi("/api/batches/latest", latestBatchesSchema);
  return { data: response.data.slice(0, 6), fetchedAt: Date.now() };
}
