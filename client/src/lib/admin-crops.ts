import { z } from "zod";
import { BATCH_CATEGORIES } from "@/constants/batch-filters";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage, harvestResponseSucceeded } from "@/lib/harvest-response";

const cropSchema = z.object({
  _id: z.string().regex(/^[0-9a-f]{24}$/i),
  name: z.string().min(1),
  category: z.enum(BATCH_CATEGORIES),
  image: z.string().min(1),
  season: z.string().min(1),
  description: z.string().min(1),
  isActive: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});
const cropsSchema = z.object({ success: z.literal(true), data: z.array(cropSchema) });
const cropResponseSchema = z.object({ success: z.literal(true), data: cropSchema });
export type AdminCrop = z.infer<typeof cropSchema>;

// Same rules as createCropSchema/updateCropSchema on the server, so the form
// never sends a body the API will reject.
export const cropInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name must be 120 characters or fewer"),
  category: z.enum(BATCH_CATEGORIES),
  image: z.string().trim().min(1, "Image URL is required").refine(
    (value) => /^https?:\/\//i.test(value) || (value.startsWith("/") && !value.startsWith("//")),
    "Enter a valid http(s) URL or root-relative image path",
  ),
  season: z.string().trim().min(1, "Season is required").max(120, "Season must be 120 characters or fewer"),
  description: z.string().trim().min(1, "Description is required").max(2000, "Description must be 2000 characters or fewer"),
});
export type CropInput = z.infer<typeof cropInputSchema>;

async function cropRequest(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", token: string, body?: CropInput | { isActive: boolean }, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    });
  } catch (reason) {
    if (signal?.aborted) throw reason;
    throw new Error("Unable to reach the crop service. Check your connection and retry.");
  }
  const parsed: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(apiResponseMessage(parsed) || (response.status === 401
      ? "Your session expired. Log in again."
      : response.status === 403
        ? "Crop management is available to admin accounts only."
        : response.status === 404
          ? "This crop no longer exists. Refresh the list."
          : response.status === 409
            ? method === "DELETE"
              ? "This crop is referenced by a batch and cannot be deleted."
              : "This crop changed or conflicts with existing data. Refresh the list and try again."
            : response.status === 400
              ? "The crop details are invalid. Review the form and try again."
              : "The crop service is unavailable. Please try again."));
  }
  return parsed;
}

function parseCropResponse(body: unknown, action: string): AdminCrop {
  const result = cropResponseSchema.safeParse(body);
  if (!result.success || !harvestResponseSucceeded(body)) {
    throw new Error(`Unable to confirm ${action}. Refresh the crop list to check the result.`);
  }
  return result.data.data;
}

export async function getAdminCrops(token: string, signal: AbortSignal): Promise<AdminCrop[]> {
  const body = await cropRequest("/api/crops/admin", "GET", token, undefined, signal);
  const result = cropsSchema.safeParse(body);
  if (!result.success) throw new Error("The crop service returned an invalid list. Please retry.");
  return result.data.data;
}

export async function createAdminCrop(input: CropInput, token: string): Promise<AdminCrop> {
  const body = await cropRequest("/api/crops", "POST", token, input);
  return parseCropResponse(body, "creation");
}

export async function updateAdminCrop(id: string, input: CropInput, token: string): Promise<AdminCrop> {
  const body = await cropRequest(`/api/crops/${encodeURIComponent(id)}`, "PATCH", token, input);
  return parseCropResponse(body, "the update");
}

export async function setAdminCropActive(id: string, isActive: boolean, token: string): Promise<AdminCrop> {
  const body = await cropRequest(`/api/crops/${encodeURIComponent(id)}`, "PATCH", token, { isActive });
  return parseCropResponse(body, "the status change");
}

export async function deleteAdminCrop(id: string, token: string): Promise<string> {
  const body = await cropRequest(`/api/crops/${encodeURIComponent(id)}`, "DELETE", token);
  if (!harvestResponseSucceeded(body)) {
    throw new Error("The service did not confirm deletion. Refresh the crop list before trying again.");
  }
  return apiResponseMessage(body) || "Crop deleted successfully.";
}
