"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

/** A cached profile younger than this is trusted without an API round trip. */
const PROFILE_FRESH_MS = 30_000;
/** Beyond this age the cache is dropped instead of rendered while it revalidates. */
const PROFILE_MAX_AGE_MS = 10 * 60_000;

type CachedProfileEntry = { userId: string; profile: DashboardProfile; storedAt: number };
type ProfileState =
  | { key: string; status: "ready"; profile: DashboardProfile }
  | { key: string; status: "error"; message: string; critical: boolean };

// Survives sub-route navigation within the tab; sessionStorage survives reloads.
// Scoped per origin so a cached profile never leaks across apps on one host.
let memoryProfileCache: CachedProfileEntry | null = null;

function profileCacheStorageKey() {
  return typeof window === "undefined" ? null : `krishihaat:dashboard-profile:${window.location.origin}`;
}

/** Last known profile for this user, if any, plus whether it is still fresh. */
function readCachedProfile(userId: string | undefined): { profile: DashboardProfile; fresh: boolean } | null {
  if (!userId) return null;
  const now = Date.now();
  const candidates: Array<CachedProfileEntry | null> = [memoryProfileCache];
  const storageKey = profileCacheStorageKey();
  if (storageKey) {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) candidates.push(JSON.parse(raw) as CachedProfileEntry);
    } catch {
      // Unavailable or corrupt storage: fall back to the memory entry only.
    }
  }
  for (const entry of candidates) {
    if (!entry || entry.userId !== userId || typeof entry.storedAt !== "number") continue;
    const age = now - entry.storedAt;
    if (age >= PROFILE_MAX_AGE_MS) continue;
    const validated = profileResponseSchema.safeParse({ success: true, data: entry.profile });
    if (!validated.success || validated.data.data.id !== userId) continue;
    return { profile: validated.data.data, fresh: age < PROFILE_FRESH_MS };
  }
  return null;
}

function writeCachedProfile(userId: string, profile: DashboardProfile) {
  const entry: CachedProfileEntry = { userId, profile, storedAt: Date.now() };
  memoryProfileCache = entry;
  const storageKey = profileCacheStorageKey();
  if (storageKey) {
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(entry));
    } catch {
      // Storage full or blocked: the in-memory entry still covers this tab.
    }
  }
}

function clearCachedProfile() {
  memoryProfileCache = null;
  const storageKey = profileCacheStorageKey();
  if (storageKey) {
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore unavailable storage.
    }
  }
}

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

const skeletonPulse = "motion-safe:animate-pulse bg-secondary";

/** Compact skeleton for the main dashboard panel; the shell stays mounted around it. */
export function DashboardPanelSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard content" className="space-y-6">
      <span className="sr-only">Loading dashboard content…</span>
      <div className="space-y-3">
        <span aria-hidden="true" className={`block h-7 w-56 max-w-full rounded-lg ${skeletonPulse}`} />
        <span aria-hidden="true" className={`block h-4 w-80 max-w-full rounded ${skeletonPulse}`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <span key={index} aria-hidden="true" className={`block h-24 rounded-2xl ${skeletonPulse}`} />
        ))}
      </div>
      <div className={`h-11 w-full rounded-2xl ${skeletonPulse}`} aria-hidden="true" />
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} aria-hidden="true" className={`block h-10 w-full rounded-lg ${skeletonPulse}`} />
        ))}
      </div>
    </div>
  );
}

/** Shell-shaped fallback used while the dashboard layout itself is still resolving. */
export function DashboardShellSkeleton() {
  const bar = (className: string) => <span aria-hidden="true" className={`block rounded-lg ${className} ${skeletonPulse}`} />;
  return (
    <div role="status" aria-label="Loading dashboard"
      className="min-h-dvh bg-background lg:grid lg:grid-cols-[250px_minmax(0,1fr)]"
      style={{ "--background": "#F6F8F7", "--sidebar": "#FFFFFF", "--border": "#E2E8E5" } as CSSProperties}>
      <span className="sr-only">Loading dashboard…</span>
      <aside aria-hidden="true" className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar px-4 py-6 lg:flex">
        {bar("h-9 w-32")}
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, index) => <span key={index} className={`block h-11 w-full rounded-xl ${skeletonPulse}`} />)}
        </div>
      </aside>
      <div className="min-w-0">
        <header aria-hidden="true" className="flex h-18 items-center justify-between border-b px-4 sm:px-6">
          {bar("h-5 w-40")} {bar("h-9 w-9 rounded-full")}
        </header>
        <main className="mx-auto w-full min-w-0 max-w-[100rem] space-y-6 px-4 py-6 sm:p-6 xl:p-8">
          <DashboardPanelSkeleton />
        </main>
      </div>
    </div>
  );
}

export function DashboardGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session, isPending, error: sessionError, refetch } = useSession();
  const userId = session?.user.id;
  const sessionId = session?.session.id;
  // Revalidation ticks do not change `key`: a refresh (manual or on focus)
  // must never invalidate the profile that is already on screen.
  const [refreshTick, setRefreshTick] = useState(0);
  const [state, setState] = useState<ProfileState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutLock = useRef(false);
  // The profile key deliberately excludes the pathname: switching dashboard
  // sub-routes must not invalidate an already verified profile.
  const key = JSON.stringify([userId, sessionId]);
  // Set when the user explicitly asks for a fresh profile (ignores cache freshness).
  const forcedTick = useRef(-1);
  const cached = readCachedProfile(userId);
  const refreshProfile = () => {
    forcedTick.current = refreshTick + 1;
    setRefreshTick((previous) => previous + 1);
  };
  const updateProfile = (saved: DashboardProfile) => {
    if (saved.id !== userId || !userId) return;
    writeCachedProfile(userId, saved);
    setState((previous) => previous?.key === key && previous.status === "ready"
      ? { ...previous, profile: saved }
      : previous);
  };
  const returnPath = pathname === "/dashboard" || pathname.startsWith("/dashboard/")
    ? `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`
    : "/dashboard";
  const loginHref = `/login?returnTo=${encodeURIComponent(returnPath)}`;

  const stateForCurrentKey = state?.key === key ? state : null;
  const currentError = stateForCurrentKey?.status === "error" ? stateForCurrentKey : null;
  // Render the freshest profile we have: the verified response for this key,
  // otherwise the cached one, unless a critical error invalidated it.
  const usableProfile = stateForCurrentKey?.status === "ready"
    ? stateForCurrentKey.profile
    : currentError?.critical
      ? null
      : cached?.profile ?? null;

  useEffect(() => {
    // Only BetterAuth determines whether the cookie session is absent. A
    // rejected API JWT does not establish that the login session has ended.
    if (loggingOut || isPending || sessionError) return;
    if (!userId) {
      clearCachedProfile();
      router.replace(loginHref);
    }
  }, [isPending, sessionError, userId, loginHref, router, loggingOut]);

  useEffect(() => {
    if (!userId || isPending || sessionError || loggingOut) return;
    const cachedNow = readCachedProfile(userId);
    if (cachedNow?.fresh && forcedTick.current !== refreshTick) return;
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
          setState({ key, status: "error", critical: true, message: "The service rejected your access token. Retry to obtain a fresh token, or log in again if this continues." });
          return;
        }
        if (!response.ok) {
          setState({ key, status: "error", critical: response.status === 403 || response.status === 404, message: response.status === 403
            ? "Your account cannot access the dashboard."
            : response.status === 404
              ? "Your account profile could not be found."
              : "Unable to verify dashboard access. Please try again." });
          return;
        }
        const body: unknown = await response.json();
        const result = profileResponseSchema.safeParse(body);
        if (!result.success || result.data.data.id !== userId) throw new Error("Invalid profile response");
        if (!controller.signal.aborted) {
          writeCachedProfile(userId, result.data.data);
          setState({ key, status: "ready", profile: result.data.data });
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          const rejected = reason instanceof AccessTokenError && (reason.status === 401 || reason.status === 403);
          setState({
            key,
            status: "error",
            critical: rejected,
            message: reason instanceof AccessTokenError && reason.status === 401
              ? "Unable to obtain an access token for your session. Retry the session check, or log in again if this continues."
              : reason instanceof AccessTokenError && reason.status === 403
                ? "The authentication service denied access to an access token. Your account cannot access the dashboard."
                : "Unable to verify your account with the service. Your session has not been signed out. Please retry.",
          });
        }
      }
    }

    void verifyProfile();
    return () => controller.abort();
  }, [userId, sessionId, refreshTick, key, isPending, sessionError, loggingOut]);

  useEffect(() => {
    if (!userId) return;
    // Revalidate on focus only once the cached profile has gone stale; a fresh
    // profile renders immediately and refreshes quietly in the background.
    const onFocus = () => {
      if (readCachedProfile(userId)?.fresh) return;
      setRefreshTick((previous) => previous + 1);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [userId]);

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
      clearCachedProfile();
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

  // Blocking gate only when there is no profile to show at all: either the
  // initial session check is still in flight, or a verified error occurred.
  if (!usableProfile && (sessionError || currentError)) {
    const message = currentError
      ? currentError.message : "Unable to check your login session. Please try again.";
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

  if (!usableProfile) {
    if (isPending) return <DashboardLoading />;
    if (!userId) return <DashboardLoading message="Redirecting to login…" />;
    return <DashboardLoading />;
  }

  // This guard controls UI only. Every future protected data operation must use
  // an authenticated backend endpoint that independently authorizes the caller.
  const profile = usableProfile;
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
