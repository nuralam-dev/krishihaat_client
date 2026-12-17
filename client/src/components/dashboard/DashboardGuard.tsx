"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { getAccessToken, signOut, useSession } from "@/lib/auth-client";
import { dashboardNavigation } from "./navigation";

const profileResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    id: z.string().min(1),
    name: z.string(),
    email: z.string(),
    role: z.enum(["user", "operator", "admin"]),
    isVerified: z.boolean(),
  }),
});
type DashboardProfile = z.infer<typeof profileResponseSchema>["data"];
type ProfileState =
  | { key: string; status: "ready"; profile: DashboardProfile }
  | { key: string; status: "error"; message: string }
  | { key: string; status: "unauthenticated" };

type DashboardContextValue = {
  profile: DashboardProfile;
  logout: () => Promise<void>;
  loggingOut: boolean;
  logoutError: string;
  refreshProfile: () => void;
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
  const { data: session, isPending, error: sessionError, refetch } = useSession();
  const userId = session?.user.id;
  const sessionId = session?.session.id;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ProfileState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutLock = useRef(false);
  const key = JSON.stringify([userId, sessionId, pathname, attempt]);
  const refreshProfile = () => setAttempt((previous) => previous + 1);
  const returnPath = pathname === "/dashboard" || pathname.startsWith("/dashboard/")
    ? `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`
    : "/dashboard";
  const loginHref = `/login?returnTo=${encodeURIComponent(returnPath)}`;

  useEffect(() => {
    if (loggingOut || isPending || sessionError) return;
    if (!userId || (state?.key === key && state.status === "unauthenticated")) {
      router.replace(loginHref);
    }
  }, [isPending, sessionError, userId, state, key, loginHref, router, loggingOut]);

  useEffect(() => {
    if (!userId || isPending || sessionError || loggingOut) return;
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
          setState({ key, status: "unauthenticated" });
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
      } catch {
        if (!controller.signal.aborted) {
          setState({ key, status: "error", message: "Unable to verify your account with the service. Retry or log in again." });
        }
      }
    }

    void verifyProfile();
    return () => controller.abort();
  }, [userId, sessionId, pathname, attempt, key, isPending, sessionError, loggingOut]);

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
  if (isPending) return <DashboardLoading />;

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
              if (sessionError) void refetch().catch(() => {});
            }}>Retry</Button>
            <Link href={loginHref} className="inline-flex min-h-11 items-center text-primary underline">Log in again</Link>
            <Button type="button" variant="outline" className="min-h-11" onClick={logout}>Logout</Button>
          </div>
          {logoutError && <p role="alert" className="text-sm text-destructive">{logoutError}</p>}
        </section>
      </main>
    );
  }

  if (!userId || state?.status === "unauthenticated" && state.key === key) return <DashboardLoading message="Redirecting to login…" />;
  if (!state || state.key !== key || state.status !== "ready") return <DashboardLoading />;

  // This guard controls UI only. Every future protected data operation must use
  // an authenticated backend endpoint that independently authorizes the caller.
  const profile = state.profile;
  const overviewHref = dashboardNavigation[profile.role].overviewHref;
  const allowed = pathname === "/dashboard" || pathname === "/dashboard/profile" || pathname === "/dashboard/operator/my-harvests" || pathname === overviewHref || pathname.startsWith(`${overviewHref}/`);

  return (
    <DashboardContext.Provider value={{ profile, logout, loggingOut, logoutError, refreshProfile }}>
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
