import { z } from "zod";
import { harvestFieldsSchema } from "@/lib/add-harvest";

export const emptyHarvestValues = { cropId: "", title: "", image: "", district: "", harvestDate: "", totalKg: "", minOrderKg: "", pricePerKg: "", deliveryCharge: "", description: "" };
export type HarvestValues = typeof emptyHarvestValues;
export type HarvestField = keyof HarvestValues;
export const harvestNumericFields = ["totalKg", "minOrderKg", "pricePerKg", "deliveryCharge"] as const;

export const ownedHarvestSchema = z.object({
  success: z.literal(true),
  data: z.object({
    _id: z.string().regex(/^[0-9a-f]{24}$/i),
    cropId: z.string().regex(/^[0-9a-f]{24}$/),
    cropName: z.string(), title: z.string(), image: z.string().nullable(),
    district: z.string(), description: z.string(),
    harvestDate: z.union([z.iso.date(), z.iso.datetime({ offset: true })]),
    totalKg: z.number().int().positive(), availableKg: z.number().nonnegative(),
    minOrderKg: z.number().int().positive(), pricePerKg: z.number().positive(),
    deliveryCharge: z.number().nonnegative(), status: z.string(),
  }).refine((batch) => batch.availableKg <= batch.totalKg),
});
export type OwnedHarvest = z.infer<typeof ownedHarvestSchema>["data"];

export function harvestFormValues(batch: OwnedHarvest): HarvestValues {
  return {
    cropId: batch.cropId, title: batch.title, image: batch.image ?? "",
    district: batch.district, description: batch.description,
    harvestDate: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(batch.harvestDate)),
    totalKg: String(batch.totalKg), minOrderKg: String(batch.minOrderKg),
    pricePerKg: String(batch.pricePerKg), deliveryCharge: String(batch.deliveryCharge),
  };
}

export function harvestInput(values: HarvestValues) {
  return {
    ...values,
    ...Object.fromEntries(harvestNumericFields.map((field) => [field, values[field].trim() ? Number(values[field]) : NaN])),
  };
}

/** Only allowlisted, changed fields enter a PATCH, with server-derived stock kept local. */
export function prepareHarvestUpdate(values: HarvestValues, original: OwnedHarvest) {
  const baseline = harvestFormValues(original);
  const input = harvestInput(values);
  const previous = harvestInput(baseline);
  const changes = Object.fromEntries((Object.keys(emptyHarvestValues) as HarvestField[])
    .filter((field) => {
      const value = input[field];
      const before = previous[field];
      return (typeof value === "string" ? value.trim() : value) !== (typeof before === "string" ? before.trim() : before);
    }).map((field) => [field, input[field]]));

  return harvestFieldsSchema.partial().superRefine((patch, context) => {
    if (!Object.keys(patch).length) context.addIssue({ code: "custom", message: "Change at least one field before saving." });
    const totalKg = patch.totalKg ?? original.totalKg;
    const minOrderKg = patch.minOrderKg ?? original.minOrderKg;
    const soldKg = original.totalKg - original.availableKg;
    if (totalKg < soldKg) context.addIssue({ code: "custom", path: ["totalKg"], message: `Total quantity cannot be less than the ${soldKg} kg already sold.` });
    if (minOrderKg > totalKg) context.addIssue({ code: "custom", path: ["minOrderKg"], message: "Minimum order cannot exceed total kg." });
  }).safeParse(changes);
}
