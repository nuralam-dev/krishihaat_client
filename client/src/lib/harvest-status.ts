import type { BatchNextStatus, BatchStatus } from "@/types/batch";

/** Mirrors the backend transition rules; the API remains authoritative. */
export function getHarvestStatusTransitions(status: BatchStatus): readonly BatchNextStatus[] {
  switch (status) {
    case "open": return ["dispatched", "cancelled"];
    case "dispatched": return ["delivered"];
    default: return [];
  }
}
