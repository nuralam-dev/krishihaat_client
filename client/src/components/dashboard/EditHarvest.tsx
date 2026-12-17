"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
    return <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>Edit harvest</h1>
      <p role="alert">Only verified operators can edit harvests. Your account must be verified by an admin.</p>
      {profile.role === "operator" && <Button variant="outline" onClick={refreshProfile}>Refresh verification status</Button>}
      <p><Link href="/dashboard/operator/my-harvests" className="text-primary underline">Cancel</Link></p>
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

  if (loading) return <section className="space-y-4"><h1>Edit harvest</h1><p role="status">Loading harvest…</p><Link href="/dashboard/operator/my-harvests" className="text-primary underline">Cancel</Link></section>;
  if (error) return <section className="space-y-4 rounded-2xl border bg-card p-6">
    <h1>Edit harvest</h1><p role="alert" className="text-destructive">{error}</p>
    <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
    <p><Link href="/dashboard/operator/my-harvests" className="text-primary underline">Cancel</Link></p>
  </section>;
  return batch ? <HarvestForm key={`${batchId}-${attempt}`} batch={batch} onReload={() => setAttempt((value) => value + 1)} /> : null;
}
