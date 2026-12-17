import { z } from "zod";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { harvestImageUrl } from "@/lib/harvest-image";

export function dhakaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function nextDhakaDay() {
  const date = new Date(`${dhakaToday()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export const harvestFieldsSchema = z.strictObject({
  cropId: z.string().regex(/^[0-9a-f]{24}$/, "Choose an active crop."),
  title: z.string().trim().min(1, "Enter a title.").max(160),
  image: z.string().trim().min(1, "Enter a valid image URL").max(500).refine((value) => harvestImageUrl(value) !== null, "Enter a valid image URL"),
  district: z.enum(BANGLADESH_DISTRICTS, { error: "Choose a district." }),
  harvestDate: z.iso.date({ error: "Choose a valid harvest date." }).refine((value) => value > dhakaToday(), "Choose a day after today in Asia/Dhaka."),
  totalKg: z.number().int().positive("Enter a positive whole number."),
  minOrderKg: z.number().int().positive("Enter a positive whole number."),
  pricePerKg: z.number().positive("Price must be greater than zero."),
  deliveryCharge: z.number().nonnegative("Delivery charge cannot be negative."),
  description: z.string().trim().min(1, "Enter a description.").max(2000),
});

export const addHarvestSchema = harvestFieldsSchema.refine((value) => value.minOrderKg <= value.totalKg, {
  message: "Minimum order cannot exceed total kg.", path: ["minOrderKg"],
});
