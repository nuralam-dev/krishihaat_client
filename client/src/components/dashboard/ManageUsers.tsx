"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { approveOperator, getOperators, type AdminUser } from "@/lib/admin-users";
import { useDashboard } from "./DashboardGuard";

export function ManageUsers() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return <section className="space-y-4 rounded-2xl border bg-card p-6"><h1>Manage Users</h1><p role="alert">Only admins can manage operator verification.</p></section>;
  }
  return <OperatorVerification />;
}

function OperatorVerification() {
  const [operators, setOperators] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [approvalError, setApprovalError] = useState("");
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const users = await getOperators(controller.signal);
        if (!controller.signal.aborted) setOperators(users);
      } catch (reason) {
        if (!controller.signal.aborted) setLoadError(reason instanceof Error && reason.message ? reason.message : "Unable to load operators. Please retry.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setLoading(true);
    setAttempt((previous) => previous + 1);
  }

  async function approve() {
    if (!selected || selected.isVerified || lock.current) return;
    lock.current = true;
    setPending(true);
    setApprovalError("");
    setSuccess("");
    try {
      const updated = await approveOperator(selected.id);
      setOperators((previous) => previous.map((user) => user.id === updated.id ? updated : user));
      setSuccess(`${updated.name || updated.email} is now verified. The operator can refresh verification status in their dashboard.`);
      setSelected(null);
      refresh();
    } catch (reason) {
      setApprovalError(reason instanceof Error && reason.message ? reason.message : "Unable to confirm approval. Close this dialog and refresh the list before retrying.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return <section className="space-y-5" aria-labelledby="manage-users-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 id="manage-users-title">Manage Users</h1><p className="mt-2 text-muted-foreground">Review registered operators and approve their accounts.</p></div>
      <Button type="button" variant="outline" className="min-h-11" disabled={loading || pending} onClick={refresh}>Refresh operators</Button>
    </div>
    {success && <p role="status" className="rounded-xl bg-secondary p-4 text-secondary-foreground">{success}</p>}
    {loading ? <div role="status" className="space-y-3"><p className="text-muted-foreground">Loading operators…</p>{Array.from({ length: 3 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}</div>
      : loadError ? <div className="space-y-3 rounded-2xl border bg-card p-6"><p role="alert" className="text-destructive">{loadError}</p><Button type="button" className="min-h-11" onClick={refresh}>Retry</Button></div>
      : operators.length === 0 ? <p role="status" className="rounded-2xl border bg-card p-6">No operators have registered yet.</p>
      : <div className="overflow-x-auto rounded-2xl border bg-card text-card-foreground">
        <table className="w-full min-w-[760px] text-left text-sm">
          <caption className="sr-only">Registered operators and verification status</caption>
          <thead className="bg-secondary text-secondary-foreground"><tr>{["Name", "Email", "Farm name", "District", "Verification", "Action"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y">{operators.map((operator) => <tr key={operator.id}>
            <th scope="row" className="px-4 py-4 font-medium">{operator.name || "Not provided"}</th>
            <td className="break-all px-4 py-4">{operator.email}</td>
            <td className="px-4 py-4">{operator.farmName || "Not provided"}</td>
            <td className="px-4 py-4">{operator.district || "Not provided"}</td>
            <td className="px-4 py-4"><span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${operator.isVerified ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>{operator.isVerified ? "Verified" : "Pending"}</span></td>
            <td className="px-4 py-4">{!operator.isVerified && <Button type="button" className="min-h-11" disabled={pending} aria-label={`Approve ${operator.name || operator.email}`} onClick={() => { setApprovalError(""); setSelected(operator); }}>Approve</Button>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    {selected && <ApprovalDialog operator={selected} pending={pending} error={approvalError} onConfirm={() => void approve()} onClose={() => { if (!lock.current) setSelected(null); }} />}
  </section>;
}

function ApprovalDialog({ operator, pending, error, onConfirm, onClose }: {
  operator: AdminUser; pending: boolean; error: string; onConfirm: () => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={pending}
    onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/50">
    <h2 id={`${id}-title`} className="text-xl font-semibold">Approve operator?</h2>
    <p id={`${id}-description`} className="mt-3 break-words text-muted-foreground">Verify {operator.name || "this operator"} ({operator.email}){operator.farmName ? ` from ${operator.farmName}` : ""}? This grants access to verified operator actions.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <Button type="button" variant="outline" className="min-h-11" autoFocus disabled={pending} onClick={onClose}>Cancel</Button>
      <Button type="button" className="min-h-11" disabled={pending} onClick={onConfirm}>{pending ? "Approving…" : "Confirm approval"}</Button>
    </div>
  </dialog>;
}
