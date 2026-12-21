"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { AccessTokenError, getAccessToken, signOut, useSession } from "@/lib/auth-client";
import { dashboardNavigation } from "./navigation";

export const profileResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().min(1),
    name: z.string(),
    email: z.string(),
    role: z.enum(["user", "operator", "admin"]),
    isVerified: z.boolean(),
    image: z.string().nullish(),
    phone: z.string().default(""),
    district: z.string().default(""),
    address: z.string().default(""),
    farmName: z.string().default(""),
  }),
});
type DashboardProfile = z.infer<typeof profileResponseSchema>["data"];
type ProfileState =
  | { key: string; status: "ready"; profile: DashboardProfile }
  | { key: string; status: "error"; message: string };

type DashboardContextValue = {
  profile: DashboardProfile;
  logout: () => Promise<void>;
  loggingOut: boolean;
  logoutError: string;
  refreshProfile: () => void;
  updateProfile: (profile: DashboardProfile) => void;
};
const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error("Dashboard components require DashboardGuard.");
  return context;
}

export function DashboardLoading({ message = "Checking dashboard access…" }: { message?: string }) {
  return (
    <main className="container flex min-h-dvh items-center justify-center py-12">
      <div role="status" className="flex items-center gap-3 text-muted-foreground">
        <span aria-hidden="true" className="size-8 rounded-full bg-secondary motion-safe:animate-pulse" />
        {message}
      </div>
    </main>
  );
}

export function DashboardGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, isPending, isRefetching, error: sessionError, refetch } = useSession();
  const userId = session?.user.id;
  const sessionId = session?.session.id;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ProfileState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutLock = useRef(false);
  const key = JSON.stringify([userId, sessionId, pathname, attempt]);
  const refreshProfile = () => setAttempt((previous) => previous + 1);
  const updateProfile = (saved: DashboardProfile) => {
    if (saved.id !== userId) return;
    setState((previous) => previous?.key === key && previous.status === "ready"
      ? { ...previous, profile: saved }
      : previous);
  };
  const returnPath = pathname === "/dashboard" || pathname.startsWith("/dashboard/")
    ? `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`
    : "/dashboard";
  const loginHref = `/login?returnTo=${encodeURIComponent(returnPath)}`;

  useEffect(() => {
    // Only BetterAuth determines whether the cookie session is absent. A
    // rejected API JWT does not establish that the login session has ended.
    if (loggingOut || isPending || isRefetching || sessionError) return;
    if (!userId) {
      router.replace(loginHref);
    }
  }, [isPending, isRefetching, sessionError, userId, loginHref, router, loggingOut]);

  useEffect(() => {
    if (!userId || isPending || isRefetching || sessionError || loggingOut) return;
    const controller = new AbortController();

    async function verifyProfile() {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim()
          || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
        if (!baseUrl) throw new Error("API is not configured");
        const base = new URL(baseUrl);
        if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error("Invalid API origin");
        const token = await getAccessToken();
        if (controller.signal.aborted) return;
        const response = await fetch(new URL("/api/users/me", base), {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setState({ key, status: "error", message: "The service rejected your access token. Retry to obtain a fresh token, or log in again if this continues." });
          return;
        }
        if (!response.ok) {
          setState({ key, status: "error", message: response.status === 403
            ? "Your account cannot access the dashboard."
            : response.status === 404
              ? "Your account profile could not be found."
              : "Unable to verify dashboard access. Please try again." });
          return;
        }
        const body: unknown = await response.json();
        const result = profileResponseSchema.safeParse(body);
        if (!result.success || result.data.data.id !== userId) throw new Error("Invalid profile response");
        if (!controller.signal.aborted) setState({ key, status: "ready", profile: result.data.data });
      } catch (reason) {
        if (!controller.signal.aborted) {
          setState({ key, status: "error", message: reason instanceof AccessTokenError && reason.status === 401
            ? "Unable to obtain an access token for your session. Retry the session check, or log in again if this continues."
            : reason instanceof AccessTokenError && reason.status === 403
              ? "The authentication service denied access to an access token. Your account cannot access the dashboard."
              : "Unable to verify your account with the service. Your session has not been signed out. Please retry." });
        }
      }
    }

    void verifyProfile();
    return () => controller.abort();
  }, [userId, sessionId, pathname, attempt, key, isPending, isRefetching, sessionError, loggingOut]);

  useEffect(() => {
    const onFocus = () => setAttempt((previous) => previous + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  async function logout() {
    if (logoutLock.current) return;
    logoutLock.current = true;
    setLoggingOut(true);
    setLogoutError("");
    let succeeded = false;
    try {
      const result = await signOut();
      if (result.error) {
        setLogoutError("Unable to log out. Please try again.");
        return;
      }
      succeeded = true;
      router.replace("/");
      router.refresh();
    } catch {
      setLogoutError("Unable to connect. Please try logging out again.");
    } finally {
      if (!succeeded) {
        logoutLock.current = false;
        setLoggingOut(false);
      }
    }
  }

  if (loggingOut) return <DashboardLoading message="Logging out…" />;
  if (isPending || isRefetching) return <DashboardLoading />;

  if (sessionError || (state?.key === key && state.status === "error")) {
    const message = state?.key === key && state.status === "error"
      ? state.message : "Unable to check your login session. Please try again.";
    return (
      <main className="container flex min-h-dvh items-center justify-center py-12">
        <section aria-labelledby="dashboard-error" className="w-full max-w-lg space-y-5 rounded-2xl border bg-card p-6 text-card-foreground">
          <h1 id="dashboard-error">Dashboard unavailable</h1>
          <p role="alert" className="text-muted-foreground">{message}</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-11" onClick={() => {
              refreshProfile();
              void refetch().catch(() => {});
            }}>Retry</Button>
            <Link href={loginHref} className="inline-flex min-h-11 items-center text-primary underline">Log in again</Link>
            <Button type="button" variant="outline" className="min-h-11" onClick={logout}>Logout</Button>
          </div>
          {logoutError && <p role="alert" className="text-sm text-destructive">{logoutError}</p>}
        </section>
      </main>
    );
  }

  if (!userId) return <DashboardLoading message="Redirecting to login…" />;
  if (!state || state.key !== key || state.status !== "ready") return <DashboardLoading />;

  // This guard controls UI only. Every future protected data operation must use
  // an authenticated backend endpoint that independently authorizes the caller.
  const profile = state.profile;
  const overviewHref = dashboardNavigation[profile.role].overviewHref;
  // operator/my-harvests is an operator page: without the role check any signed-in
  // role (e.g. a buyer) could open it, bypassing the role-scoped navigation.
  const allowed = (profile.role === "user" && (pathname === "/dashboard/user/orders" || pathname === "/dashboard/user/payments" || pathname === "/dashboard/buyer")) || pathname === "/dashboard" || pathname === "/dashboard/profile" || (profile.role === "operator" && pathname === "/dashboard/operator/my-harvests") || pathname === overviewHref || pathname.startsWith(`${overviewHref}/`);

  return (
    <DashboardContext.Provider value={{ profile, logout, loggingOut, logoutError, refreshProfile, updateProfile }}>
      {allowed ? children : (
        <main className="container flex min-h-dvh items-center justify-center py-12">
          <section aria-labelledby="dashboard-forbidden" className="w-full max-w-lg space-y-5 rounded-2xl border bg-card p-6 text-card-foreground">
            <h1 id="dashboard-forbidden">Access restricted</h1>
            <p role="alert" className="text-muted-foreground">This dashboard section is not available for your account role.</p>
            <Link href={overviewHref} className="inline-flex min-h-11 items-center text-primary underline">Go to your overview</Link>
            <div><Button type="button" variant="outline" className="min-h-11" onClick={logout}>Logout</Button></div>
            {logoutError && <p role="alert" className="text-sm text-destructive">{logoutError}</p>}
          </section>
        </main>
      )}
    </DashboardContext.Provider>
  );
}
