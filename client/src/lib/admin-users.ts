"use client";

import { z } from "zod";
import { getAccessToken } from "@/lib/auth-client";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage as apiResponseMessage } from "@/lib/harvest-response";

export const ADMIN_USER_ROLES = ["user", "operator", "admin"] as const;
export type AdminUserRole = (typeof ADMIN_USER_ROLES)[number];

const userSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/i),
  name: z.string().nullish().transform((value) => value ?? ""),
  email: z.string().min(1),
  image: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }).nullable(),
  farmName: z.string().nullish().transform((value) => value ?? ""),
  district: z.string().nullish().transform((value) => value ?? ""),
  role: z.enum(ADMIN_USER_ROLES),
  isVerified: z.boolean(),
});
const usersSchema = z.object({ success: z.literal(true), data: z.array(userSchema) });
const verificationSchema = z.object({ success: z.literal(true), data: userSchema });
export type AdminUser = z.infer<typeof userSchema>;

async function request(
  path: string,
  method: "GET" | "PATCH",
  options?: { body?: { isVerified: boolean }; signal?: AbortSignal },
) {
  const token = await getAccessToken();
  options?.signal?.throwIfAborted();
  const response = await fetch(apiUrl(path), {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(options?.body ? { body: JSON.stringify(options.body) } : {}),
    cache: "no-store",
    redirect: "error",
    signal: options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      apiResponseMessage(body) || (
        response.status === 401
          ? "Your session expired. Log in again."
          : response.status === 403
            ? "Only admins can manage users and operator verification."
            : response.status === 404
              ? "This user could not be found. Refresh the list."
              : response.status === 400
                ? "This verification update was rejected. Refresh the list and confirm the account is an operator."
                : response.status === 409
                  ? "This account changed. Refresh the list before trying again."
                  : response.status === 429
                    ? "Too many requests. Please wait before trying again."
                    : "The user service is unavailable. Please try again."
      ),
    );
  }
  return body;
}

export async function getAdminUsers(signal: AbortSignal): Promise<AdminUser[]> {
  const result = usersSchema.safeParse(await request("/api/admin/users", "GET", { signal }));
  if (!result.success) throw new Error("The user service returned an invalid list. Please retry.");
  return result.data.data;
}

export async function setOperatorVerification(id: string, isVerified: boolean): Promise<AdminUser> {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new Error("Invalid operator id. Refresh the list.");
  const result = verificationSchema.safeParse(
    await request(`/api/admin/users/${encodeURIComponent(id)}/verification`, "PATCH", {
      body: { isVerified },
    }),
  );
  if (
    !result.success
    || result.data.data.id.toLowerCase() !== id.toLowerCase()
    || result.data.data.role !== "operator"
    || result.data.data.isVerified !== isVerified
  ) {
    throw new Error(
      `Unable to confirm operator ${isVerified ? "verification" : "unverification"}. Refresh the list to check this account’s status.`,
    );
  }
  return result.data.data;
}
