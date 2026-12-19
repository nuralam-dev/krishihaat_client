"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleAlert, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAccessToken } from "@/lib/auth-client";
import { harvestApiUrl } from "@/lib/harvest-api";
import { ownedHarvestSchema, type OwnedHarvest } from "@/lib/edit-harvest";
import { harvestResponseMessage } from "@/lib/harvest-response";
import { HarvestForm } from "./AddHarvest";
import { useDashboard } from "./DashboardGuard";

export function EditHarvest({ batchId }: { batchId: string }) {
  const { profile, refreshProfile } = useDashboard();
  if (profile.role !== "operator" || !profile.isVerified) {
    return <section className="flex flex-col gap-4 rounded-2xl border border-accent/50 bg-accent/10 p-5 sm:p-6">
      <div className="flex gap-3">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-accent-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <h1>Edit harvest</h1>
          <p role="alert" className="mt-2 text-sm text-muted-foreground">Only verified operators can edit harvests. Your account must be verified by an admin.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {profile.role === "operator" && <Button variant="outline" className="min-h-11" onClick={refreshProfile}>Refresh verification status</Button>}
        <Link href="/dashboard/operator/my-harvests" className="inline-flex min-h-11 items-center text-primary underline">Cancel</Link>
      </div>
    </section>;
  }
  return <OwnedHarvestLoader key={batchId} batchId={batchId} />;
}

function OwnedHarvestLoader({ batchId }: { batchId: string }) {
  const [batch, setBatch] = useState<OwnedHarvest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      setBatch(null);
      try {
        if (!/^[0-9a-f]{24}$/i.test(batchId)) throw new Error("Invalid harvest ID.");
        const token = await getAccessToken();
        if (controller.signal.aborted) return;
        const response = await fetch(harvestApiUrl(`/api/batches/my-batches/${encodeURIComponent(batchId)}`), {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store", redirect: "error",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(harvestResponseMessage(body) || (response.status === 403 ? "Your account cannot edit this harvest."
          : response.status === 404 ? "This harvest was not found or is not owned by your account."
          : response.status === 401 ? "Your session expired. Log in again." : "Unable to load this harvest. Please try again."));
        const parsed = ownedHarvestSchema.safeParse(body);
        if (!parsed.success || parsed.data.data._id.toLowerCase() !== batchId.toLowerCase()) throw new Error("The harvest service returned an invalid response.");
        if (parsed.data.data.status !== "open") throw new Error("Only open harvests can be edited.");
        if (!controller.signal.aborted) setBatch(parsed.data.data);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Unable to load this harvest.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [batchId, attempt]);

  if (loading) return <section role="status" aria-busy="true" className="min-w-0 space-y-5">
    <div><h1>Edit harvest</h1><p className="mt-2 text-sm text-muted-foreground">Update your open harvest. Only changed fields will be saved.</p></div>
    <div className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
      <div aria-hidden="true" className="h-4 w-40 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
      <div aria-hidden="true" className="h-11 w-full rounded-xl bg-muted motion-safe:animate-pulse" />
      <div aria-hidden="true" className="h-11 w-full rounded-xl bg-muted motion-safe:animate-pulse" />
      <span className="sr-only">Loading harvest…</span>
    </div>
    <p><Link href="/dashboard/operator/my-harvests" className="text-primary underline">Cancel</Link></p>
  </section>;
  if (error) return <section className="min-w-0 space-y-5">
    <div><h1>Edit harvest</h1><p className="mt-2 text-sm text-muted-foreground">Update your open harvest. Only changed fields will be saved.</p></div>
    <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 gap-3">
        <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0"><p className="font-medium text-foreground">Unable to load this harvest</p><p className="mt-1 break-words text-sm text-muted-foreground">{error}</p></div>
      </div>
      <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
    </div>
    <p><Link href="/dashboard/operator/my-harvests" className="text-primary underline">Cancel</Link></p>
  </section>;
  return batch ? <HarvestForm key={`${batchId}-${attempt}`} batch={batch} onReload={() => setAttempt((value) => value + 1)} /> : null;
}
