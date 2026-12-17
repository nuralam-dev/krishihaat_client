/** Read API feedback without rendering arbitrary response objects. */
export function harvestResponseMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  for (const key of ["message", "error"] as const) {
    const value = (body as Record<string, unknown>)[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export function harvestResponseSucceeded(body: unknown): boolean {
  return Boolean(body && typeof body === "object" && "success" in body && body.success === true);
}
