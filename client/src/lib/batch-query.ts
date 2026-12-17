import { z } from "zod";
import { BANGLADESH_DISTRICTS, BATCH_CATEGORIES } from "@/constants/batch-filters";

export const batchQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  category: z.enum(BATCH_CATEGORIES).or(z.literal("")).default(""),
  district: z.enum(BANGLADESH_DISTRICTS).or(z.literal("")).default(""),
  sort: z.enum(["price-asc", "price-desc", "harvest-asc"]).or(z.literal("")).default(""),
  page: z.union([
    z.string().regex(/^[1-9]\d*$/).transform(Number),
    z.number(),
  ]).pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER)).default(1),
});

export type BatchQuery = z.infer<typeof batchQuerySchema>;

export function serializeBatchQuery(input: BatchQuery): string {
  const query = batchQuerySchema.parse(input);
  const params = new URLSearchParams({ page: String(query.page) });

  for (const key of ["search", "category", "district", "sort"] as const) {
    if (query[key]) params.set(key, query[key]);
  }

  return params.toString();
}
