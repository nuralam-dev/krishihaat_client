"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, Clock3, ShieldCheck, ShieldOff, SlidersHorizontal, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  ADMIN_USER_ROLES, getAdminUsers, setOperatorVerification,
  type AdminUser, type AdminUserRole,
} from "@/lib/admin-users";
import { useDashboard } from "./DashboardGuard";
import { Avatar } from "./DashboardHeader";
import { DashboardPagination } from "./DashboardPagination";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const pageSize = 10;
const controlClass = "form-control";
const actionClass = "min-h-11 gap-1.5 px-3";

const roleLabels: Record<AdminUserRole, string> = {
  user: "Buyer",
  operator: "Operator",
  admin: "Admin",
};

const roleTones: Record<AdminUserRole, string> = {
  user: "border-border bg-muted text-foreground",
  operator: "border-emerald-200 bg-emerald-50 text-emerald-700",
  admin: "border-primary/20 bg-secondary text-primary",
};

type VerificationAction = { user: AdminUser; nextVerified: boolean };
type LoadState = { attempt: number; users: AdminUser[]; error?: never } | { attempt: number; error: string; users?: never };

function messageOf(reason: unknown, fallback: string): string {
  if (reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")) {
    return "Unable to reach the user service. Check your connection and retry.";
  }
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

function displayLabel(user: AdminUser): string {
  return user.name.trim() || user.email;
}

function JoinedDate({ value }: { value: AdminUser["createdAt"] }) {
  return value ? <time dateTime={value}>{date.format(new Date(value))}</time> : <span className="text-muted-foreground">Not provided</span>;
}

function RoleBadge({ role }: { role: AdminUserRole }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium leading-4 ${roleTones[role]}`}>
      {roleLabels[role]}
    </span>
  );
}

function UsersSkeleton() {
  return (
    <div role="status" aria-label="Loading users" className="space-y-3">
      <span className="sr-only">Loading users…</span>
      <div aria-hidden="true" className="h-4 w-48 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

export function ManageUsers() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return (
      <section className="space-y-4 rounded-2xl border bg-card p-6">
        <h1>Manage Users</h1>
        <p role="alert" className="text-muted-foreground">User management is available to admin accounts only.</p>
      </section>
    );
  }
  return <UserDirectory key={profile.email} />;
}

function UserDirectory() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryString = search.toString();
  const roleFilter = ADMIN_USER_ROLES.find((value) => value === search.get("role")) ?? "";

  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);
  const [success, setSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const [selected, setSelected] = useState<VerificationAction | null>(null);
  const [pending, setPending] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const lock = useRef(false);

  const initialLoading = state === null;
  const refreshing = state !== null && state.attempt !== attempt;
  const users = state?.users ?? null;
  const loadError = state?.attempt === attempt ? state.error ?? "" : "";

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await getAdminUsers(controller.signal);
        if (!controller.signal.aborted) setState({ attempt, users: result });
      } catch (reason) {
        if (!controller.signal.aborted) {
          setState({ attempt, error: messageOf(reason, "Unable to load users. Please retry.") });
          toast.error(messageOf(reason, "Unable to load users. Please retry."));
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setActionError("");
    setAttempt((previous) => previous + 1);
  }

  function setRole(value: string) {
    const params = new URLSearchParams(queryString);
    params.delete("page");
    if (value) params.set("role", value);
    else params.delete("role");
    const next = params.toString();
    router.push(next ? `${pathname}?${next}` : pathname);
  }

  function resetFilter() {
    setRole("");
  }

  function openAction(user: AdminUser, nextVerified: boolean) {
    setDialogError("");
    setActionError("");
    setSelected({ user, nextVerified });
  }

  async function confirmVerification() {
    if (!selected || lock.current) return;
    lock.current = true;
    setPending(true);
    setDialogError("");
    setSuccess("");
    setActionError("");
    try {
      const updated = await setOperatorVerification(selected.user.id, selected.nextVerified);
      setState((previous) => (
        previous?.users
          ? { ...previous, users: previous.users.map((user) => (user.id === updated.id ? updated : user)) }
          : previous
      ));
      const label = displayLabel(updated);
      const message = updated.isVerified
        ? `${label} is now verified. The operator can refresh verification status in their dashboard.`
        : `${label} is now unverified. Operator write actions stay locked until verified again.`;
      setSuccess(message);
      toast.success(updated.isVerified ? `${label} verified.` : `${label} unverified.`);
      setSelected(null);
    } catch (reason) {
      const message = messageOf(
        reason,
        "Unable to update verification status. Close this dialog and refresh the list before retrying.",
      );
      setDialogError(message);
      setActionError(message);
      toast.error(message);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  const allUsers = users ?? [];
  const filteredUsers = roleFilter ? allUsers.filter((user) => user.role === roleFilter) : allUsers;
  const rawPage = search.get("page") ?? "1";
  const requestedPage = /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger(Number(rawPage)) ? Number(rawPage) : 1;
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const visibleUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);
  const pendingOperators = allUsers.filter((user) => user.role === "operator" && !user.isVerified).length;
  const filtersActive = Boolean(roleFilter);

  return (
    <section className="min-w-0 space-y-5" aria-labelledby="manage-users-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 id="manage-users-title">Manage Users</h1>
          <p className="mt-2 text-sm text-muted-foreground">Browse platform accounts, filter by role, and verify or unverify operators.</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11 shrink-0" disabled={initialLoading || refreshing || pending} onClick={refresh}>
          {refreshing ? "Refreshing…" : "Refresh users"}
        </Button>
      </div>

      <div className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" /> Filters
          </h2>
          {filtersActive && (
            <span className="rounded-full border border-primary/15 bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">
              Filters active
            </span>
          )}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="space-y-1.5">
            <label htmlFor="admin-user-role" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Role</label>
            <select
              id="admin-user-role"
              value={roleFilter}
              onChange={(event) => setRole(event.target.value)}
              className={controlClass}
            >
              <option value="">All</option>
              {ADMIN_USER_ROLES.map((value) => (
                <option key={value} value={value}>{roleLabels[value]}</option>
              ))}
            </select>
          </div>
          <Button type="button" variant="outline" className="min-h-11 self-end" disabled={!filtersActive} onClick={resetFilter}>
            Reset filter
          </Button>
        </div>
      </div>

      {success && (
        <p role="status" className="flex items-start gap-2.5 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {success}
        </p>
      )}
      {actionError && !selected && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {actionError}
        </div>
      )}

      {initialLoading ? (
        <UsersSkeleton />
      ) : loadError ? (
        <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-foreground">Unable to load users</p>
              <p className="mt-1 break-words text-sm text-muted-foreground">{loadError}</p>
            </div>
          </div>
          <Button type="button" className="min-h-11 shrink-0" onClick={refresh}>Retry</Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground tabular-nums">
              {filtersActive
                ? `${number.format(filteredUsers.length)} of ${number.format(allUsers.length)} users`
                : `${number.format(allUsers.length)} ${allUsers.length === 1 ? "user" : "users"}`}
            </p>
            {pendingOperators > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent-foreground">
                <Clock3 className="size-3" aria-hidden="true" />
                {number.format(pendingOperators)} {pendingOperators === 1 ? "operator" : "operators"} pending verification
              </span>
            )}
          </div>

          {filteredUsers.length === 0 ? (
            filtersActive ? (
              <EmptyState
                icon={UsersRound}
                title="No users match this role"
                description="Choose another role or reset the filter to view all registered accounts."
                action={<Button type="button" variant="outline" className="min-h-11" onClick={resetFilter}>Reset filter</Button>}
              />
            ) : (
              <EmptyState
                icon={UsersRound}
                title="No users registered yet"
                description="Registered buyers, operators and admins will appear here."
              />
            )
          ) : (
            <>
              <ul role="list" aria-label="Registered users" className="grid gap-3 lg:hidden">
                {visibleUsers.map((user) => {
                  const label = displayLabel(user);
                  return (
                    <li key={user.id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 text-card-foreground">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={label} image={user.image} />
                          <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-foreground">{user.name || "Not provided"}</p>
                          <p className="mt-0.5 break-all text-xs text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                        <RoleBadge role={user.role} />
                      </div>
                      <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">Farm name</dt>
                          <dd className="mt-1 break-words font-medium">{user.farmName || "—"}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">District</dt>
                          <dd className="mt-1 break-words font-medium">{user.district || "—"}</dd>
                        </div>
                        <div className="col-span-2 min-w-0">
                          <dt className="text-muted-foreground">Joined date</dt>
                          <dd className="mt-1 font-medium"><JoinedDate value={user.createdAt} /></dd>
                        </div>
                        <div className="col-span-2 min-w-0">
                          <dt className="text-muted-foreground">Verification</dt>
                          <dd className="mt-1">
                            {user.role === "operator"
                              ? <StatusBadge value={user.isVerified ? "verified" : "pending"} />
                              : <span className="text-muted-foreground">Not applicable</span>}
                          </dd>
                        </div>
                      </dl>
                      {user.role === "operator" && (
                        <div className="border-t pt-3">
                          {user.isVerified ? (
                            <Button
                              type="button"
                              variant="outline"
                              className={actionClass}
                              disabled={pending}
                              aria-label={`Unverify ${label}`}
                              onClick={() => openAction(user, false)}
                            >
                              <ShieldOff className="size-3.5" aria-hidden="true" /> Unverify
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              className={actionClass}
                              disabled={pending}
                              aria-label={`Verify ${label}`}
                              onClick={() => openAction(user, true)}
                            >
                              <ShieldCheck className="size-3.5" aria-hidden="true" /> Verify
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="table-panel hidden lg:block">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <caption className="sr-only">Registered platform users, roles, and operator verification status</caption>
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      {["Photo", "Name", "Email", "Role", "Farm name", "District", "Joined date", "Verification", "Action"].map((heading) => (
                        <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {visibleUsers.map((user) => {
                      const label = displayLabel(user);
                      return (
                        <tr key={user.id} className="motion-safe:transition-colors hover:bg-secondary/50">
                          <td className="px-4 py-3.5"><Avatar name={label} image={user.image} /></td>
                          <th scope="row" className="max-w-48 break-words px-4 py-3.5 font-medium">{user.name || "Not provided"}</th>
                          <td className="max-w-56 break-all px-4 py-3.5 text-xs">{user.email}</td>
                          <td className="whitespace-nowrap px-4 py-3.5"><RoleBadge role={user.role} /></td>
                          <td className="max-w-44 break-words px-4 py-3.5">{user.farmName || "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3.5">{user.district || "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3.5"><JoinedDate value={user.createdAt} /></td>
                          <td className="px-4 py-3.5">
                            {user.role === "operator"
                              ? <StatusBadge value={user.isVerified ? "verified" : "pending"} />
                              : <span className="text-muted-foreground">—</span>}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            {user.role === "operator" ? (
                              user.isVerified ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  className={actionClass}
                                  disabled={pending}
                                  aria-label={`Unverify ${label}`}
                                  onClick={() => openAction(user, false)}
                                >
                                  <ShieldOff className="size-3.5" aria-hidden="true" /> Unverify
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  className={actionClass}
                                  disabled={pending}
                                  aria-label={`Verify ${label}`}
                                  onClick={() => openAction(user, true)}
                                >
                                  <ShieldCheck className="size-3.5" aria-hidden="true" /> Verify
                                </Button>
                              )
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <DashboardPagination page={page} totalPages={totalPages} disabled={refreshing || pending} label="Users" onChange={(target) => {
                const params = new URLSearchParams(queryString);
                params.set("page", String(target));
                router.push(`${pathname}?${params}`);
              }} />
            </>
          )}
        </>
      )}

      {selected && (
        <ConfirmationDialog
          title={selected.nextVerified ? "Verify operator?" : "Unverify operator?"}
          description={
            selected.nextVerified ? (
              <>Verify <strong>{displayLabel(selected.user)}</strong> ({selected.user.email}){selected.user.farmName ? ` from ${selected.user.farmName}` : ""}? This grants access to verified operator actions.</>
            ) : (
              <>Remove verification from <strong>{displayLabel(selected.user)}</strong> ({selected.user.email})? Verified operator actions such as publishing harvests will be locked until verified again.</>
            )
          }
          pending={pending}
          error={dialogError}
          destructive={!selected.nextVerified}
          confirmLabel={selected.nextVerified ? "Confirm verification" : "Confirm unverification"}
          pendingLabel={selected.nextVerified ? "Verifying…" : "Unverifying…"}
          onConfirm={() => void confirmVerification()}
          onClose={() => { if (!lock.current) { setSelected(null); setDialogError(""); } }}
        />
      )}
    </section>
  );
}
