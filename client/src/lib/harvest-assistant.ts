import { z } from "zod";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

export const assistantMessageSchema = z.object({
  message: z.string().trim().min(1, "Enter a message.").max(500, "Keep your message within 500 characters."),
});

const recommendedBatchSchema = z.object({
  batchId: z.string().regex(/^[0-9a-f]{24}$/i),
  title: z.string(), cropName: z.string(), category: z.string(), district: z.string(),
  image: z.string().trim().nullable().optional(),
  harvestDate: z.iso.datetime({ offset: true }),
  availableKg: z.number().nonnegative(), minOrderKg: z.number().positive().optional(),
  pricePerKg: z.number().positive(), deliveryCharge: z.number().nonnegative(),
});
const assistantResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    reply: z.string().min(1),
    recommendedBatches: z.array(recommendedBatchSchema).max(5),
  }),
});
export type RecommendedHarvestBatch = z.infer<typeof recommendedBatchSchema>;
export type HarvestAssistantReply = z.infer<typeof assistantResponseSchema>["data"];

export class HarvestAssistantError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "HarvestAssistantError";
  }
}

export async function requestHarvestAssistant(message: string, token: string, signal: AbortSignal): Promise<HarvestAssistantReply> {
  const parsed = assistantMessageSchema.safeParse({ message });
  if (!parsed.success) throw new HarvestAssistantError(400, parsed.error.issues[0].message);
  signal.throwIfAborted();
  const url = apiUrl("/api/ai/harvest-assistant");
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(30000)]);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(parsed.data),
      cache: "no-store", redirect: "error",
      signal: requestSignal,
    });
  } catch (reason) {
    if (signal.aborted) throw reason;
    if (requestSignal.aborted || (reason instanceof Error && (reason.name === "TimeoutError" || reason.name === "AbortError"))) {
      throw new HarvestAssistantError(504, "The assistant took too long to respond. Please try again.");
    }
    throw new HarvestAssistantError(0, "Unable to connect to the assistant. Check your connection and try again.");
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (signal.aborted) signal.throwIfAborted();
    if (requestSignal.aborted) throw new HarvestAssistantError(504, "The assistant took too long to respond. Please try again.");
    if (response.ok) throw new HarvestAssistantError(502, "The assistant returned an unreadable response. Please try again.");
  }
  if (!response.ok) throw new HarvestAssistantError(response.status, apiResponseMessage(body) || (
    response.status === 400 ? "Check your message and keep it within 500 characters."
      : response.status === 401 ? "Your session expired. Log in again to continue."
      : response.status === 403 ? "Only buyer accounts can use the Harvest Assistant."
      : response.status === 429 ? "Too many requests. Please wait before sending another message."
      : response.status === 503 ? "The assistant is temporarily unavailable. Please try again later."
      : response.status === 504 ? "The assistant timed out. Please try again."
      : "Unable to get a reply. Please try again later."));
  const result = assistantResponseSchema.safeParse(body);
  if (!result.success) throw new HarvestAssistantError(502, "The assistant returned an invalid response. Please try again.");
  return result.data.data;
}
