import { harvestResponseMessage, harvestResponseSucceeded } from "@/lib/harvest-response";
import type { BatchNextStatus } from "@/types/batch";

export function harvestApiUrl(path: string) {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
  if (!configured) throw new Error("The service is not configured.");
  const base = new URL(configured);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error("Invalid service configuration.");
  const url = new URL(path, base.origin);
  if (url.origin !== base.origin) throw new Error("Invalid service URL.");
  return url;
}
export async function deleteHarvest(batchId: string, token: string): Promise<string> {
  const url = harvestApiUrl(`/api/batches/${encodeURIComponent(batchId)}`);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "DELETE",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Unable to confirm deletion. Refresh My harvests before trying again.");
  }
  const body: unknown = await response.json().catch(() => null);
  const message = harvestResponseMessage(body);
  if (!response.ok) {
    throw new Error(message || (response.status === 401 ? "Your session expired. Log in again."
      : response.status === 403 ? "Only verified operators can delete their own harvests."
      : response.status === 404 ? "This harvest no longer exists. Refresh My harvests."
      : response.status === 409 ? "This harvest has protected orders and cannot be deleted."
      : "Unable to delete this harvest. Refresh My harvests before trying again."));
  }
  if (!harvestResponseSucceeded(body)) {
    throw new Error(message || "The service did not confirm deletion. Refresh My harvests before trying again.");
  }
  return message || "Harvest deleted successfully.";
}

export async function updateHarvestStatus(batchId: string, nextStatus: BatchNextStatus, token: string): Promise<string> {
  const url = harvestApiUrl(`/api/batches/${encodeURIComponent(batchId)}/status`);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "PATCH",
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: nextStatus }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Unable to confirm the status change. Refresh My harvests before trying again.");
  }
  const body: unknown = await response.json().catch(() => null);
  const message = harvestResponseMessage(body);
  if (!response.ok) {
    throw new Error(message || (response.status === 400 ? "The requested status is invalid. Refresh My harvests and choose an allowed status."
      : response.status === 401 ? "Your session expired. Log in again."
      : response.status === 403 ? "Only verified operators can change the status of their own harvests."
      : response.status === 404 ? "This harvest no longer exists. Refresh My harvests."
      : response.status === 409 ? "This harvest changed or the transition is no longer allowed. Refresh My harvests."
      : "Unable to change this harvest's status. Refresh My harvests before trying again."));
  }
  if (!harvestResponseSucceeded(body)) {
    throw new Error(message || "The service did not confirm the status change. Refresh My harvests before trying again.");
  }
  return message || "Harvest status updated successfully.";
}
