export type BatchStatus = string;
export type BatchNextStatus = "dispatched" | "delivered" | "cancelled";

export type BatchAvailability = "available" | "sold_out" | "closed";

export interface Batch {
  _id: string;
  title: string;
  cropName: string;
  category: string;
  image: string | null;
  district: string;
  /** ISO 8601 date or timestamp with an explicit timezone. */
  harvestDate: string;
  pricePerKg: number;
  availableKg: number;
  minOrderKg: number;
  status: BatchStatus;
  farmName: string;
}

export interface BatchDetails extends Batch {
  description: string;
  deliveryCharge: number;
  farmerName?: string;
}
