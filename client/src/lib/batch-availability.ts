import type { Batch, BatchAvailability } from "@/types/batch";

export function getBatchAvailability(
  batch: Pick<Batch, "status" | "availableKg" | "harvestDate">,
  referenceTime: number,
): BatchAvailability {
  const harvestTime = Date.parse(
    /^\d{4}-\d{2}-\d{2}$/.test(batch.harvestDate)
      ? `${batch.harvestDate}T23:59:59.999+06:00`
      : batch.harvestDate,
  );

  if (
    batch.status !== "open"
    || !Number.isFinite(harvestTime)
    || harvestTime <= referenceTime
  ) {
    return "closed";
  }

  return batch.availableKg > 0 ? "available" : "sold_out";
}
