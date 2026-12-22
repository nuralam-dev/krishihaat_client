"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";

const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim()
  || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);

if (!apiUrl) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured.");
}

const apiOrigin = new URL(apiUrl);
if (!["http:", "https:"].includes(apiOrigin.protocol) || apiOrigin.username || apiOrigin.password) {
  throw new Error("Invalid API origin.");
}

export const authClient = createAuthClient({
  baseURL: apiOrigin.origin,
  basePath: "/api/auth",
  // DashboardGuard owns profile revalidation (TTL-gated, quiet); avoid a
  // get-session round trip every time the window regains focus.
  sessionOptions: {
    refetchOnWindowFocus: false,
  },
  fetchOptions: {
    credentials: "include",
  },
  plugins: [
    jwtClient(),
    inferAdditionalFields({
      user: {
        role: { type: "string", defaultValue: "user" },
        phone: { type: "string", defaultValue: "" },
        district: { type: "string", defaultValue: "" },
        address: { type: "string", defaultValue: "" },
        farmName: { type: "string", defaultValue: "" },
        isVerified: { type: "boolean", defaultValue: false, input: false },
      },
    }),
  ],
});

export const { useSession, signIn, signUp, signOut } = authClient;

/** Update display fields only after the authenticated profile API confirms a save. */
export function updateSessionProfile(profile: { id: string; name: string; image?: string | null }) {
  const sessionAtom = authClient.$store.atoms.session;
  const current = sessionAtom.get() as ReturnType<typeof useSession>;
  if (current.data?.user.id !== profile.id) return;
  sessionAtom.set({
    ...current,
    data: {
      ...current.data,
      user: { ...current.data.user, name: profile.name, image: profile.image ?? null },
    },
  });
}

export class AccessTokenError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "AccessTokenError";
  }
}

/** Obtain a fresh access JWT using the session cookie; never persist it. */
export async function getAccessToken(): Promise<string> {
  const { data, error } = await authClient.token({
    fetchOptions: { cache: "no-store" },
  });

  if (error) {
    throw new AccessTokenError(error.status, error.message || "Unable to obtain an access token.");
  }
  if (!data?.token) {
    throw new Error("No access token was returned.");
  }

  return data.token;
}
