"use client";

import { z } from "zod";
import { getAccessToken } from "@/lib/auth-client";

const userSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/),
  name: z.string(),
  email: z.string(),
  farmName: z.string(),
  district: z.string(),
  role: z.enum(["user", "operator", "admin"]),
  isVerified: z.boolean(),
});
const usersSchema = z.object({ success: z.literal(true), data: z.array(userSchema) });
const verificationSchema = z.object({ success: z.literal(true), data: userSchema });
export type AdminUser = z.infer<typeof userSchema>;

async function request(path: string, method: "GET" | "PATCH", signal?: AbortSignal) {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim()
    || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
  if (!configured) throw new Error("The user service is not configured.");
  const base = new URL(configured);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error("Invalid service configuration.");
  const token = await getAccessToken();
  signal?.throwIfAborted();
  const response = await fetch(new URL(path, base.origin), {
    method,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(method === "PATCH" ? { "Content-Type": "application/json" } : {}) },
    ...(method === "PATCH" ? { body: JSON.stringify({ isVerified: true }) } : {}),
    cache: "no-store", redirect: "error",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(response.status === 401 ? "Your session expired. Log in again."
      : response.status === 403 ? "Only admins can manage operator verification."
      : response.status === 404 ? "This operator could not be found. Refresh the list."
      : response.status === 400 ? "This account cannot be approved. Refresh the list and confirm it is an operator."
      : response.status === 409 ? "This account changed. Refresh the list before trying again."
      : response.status === 429 ? "Too many requests. Please wait before trying again."
      : "The user service is unavailable. Please try again.");
  }
  return response.json() as Promise<unknown>;
}

export async function getOperators(signal: AbortSignal): Promise<AdminUser[]> {
  const result = usersSchema.safeParse(await request("/api/admin/users", "GET", signal));
  if (!result.success) throw new Error("The user service returned an invalid list. Please retry.");
  return result.data.data.filter((user) => user.role === "operator");
}

export async function approveOperator(id: string): Promise<AdminUser> {
  if (!/^[0-9a-f]{24}$/.test(id)) throw new Error("Invalid operator id. Refresh the list.");
  const result = verificationSchema.safeParse(await request(`/api/admin/users/${encodeURIComponent(id)}/verification`, "PATCH"));
  if (!result.success || result.data.data.id !== id || result.data.data.role !== "operator" || !result.data.data.isVerified) {
    throw new Error("Unable to confirm approval. Refresh the list to check this operator’s status.");
  }
  return result.data.data;
}
