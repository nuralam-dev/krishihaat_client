"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, ShieldAlert } from "lucide-react";
import { z } from "zod";
import { Button, buttonVariants } from "@/components/ui/button";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getAccessToken } from "@/lib/auth-client";
import { addHarvestSchema, nextDhakaDay } from "@/lib/add-harvest";
import { harvestApiUrl as apiUrl } from "@/lib/harvest-api";
import { emptyHarvestValues, harvestFormValues, harvestInput, harvestNumericFields as numericFields, prepareHarvestUpdate, type HarvestField as Field, type OwnedHarvest } from "@/lib/edit-harvest";
import { harvestResponseMessage, harvestResponseSucceeded } from "@/lib/harvest-response";
import { useDashboard } from "./DashboardGuard";

const cropsSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string().regex(/^[0-9a-f]{24}$/), name: z.string().min(1), isActive: z.boolean().optional(),
  })),
});
type Crop = z.infer<typeof cropsSchema>["data"][number];
const controlClass = "form-control mt-2";

export function AddHarvest() {
  const { profile, refreshProfile } = useDashboard();
  if (profile.role !== "operator" || !profile.isVerified) {
    return <section className="flex flex-col gap-4 rounded-2xl border border-accent/50 bg-accent/10 p-5 sm:p-6">
      <div className="flex gap-3">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-accent-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <h1>Add harvest</h1>
          <p role="alert" className="mt-2 text-sm text-muted-foreground">Only verified operators can add harvests. Your account must be verified by an admin before it can publish batches.</p>
        </div>
      </div>
      {profile.role === "operator" && <div><Button variant="outline" className="min-h-11" onClick={refreshProfile}>Refresh verification status</Button></div>}
    </section>;
  }
  return <HarvestForm />;
}

export function HarvestForm({ batch, onReload }: { batch?: OwnedHarvest; onReload?: () => void }) {
  const editing = Boolean(batch);
  const heading = editing ? "Edit harvest" : "Add harvest";
  const id = useId();
  const router = useRouter();
  const submitting = useRef(false);
  const [values, setValues] = useState(() => batch ? harvestFormValues(batch) : emptyHarvestValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [crops, setCrops] = useState<Crop[]>([]);
  const [loading, setLoading] = useState(true);
  const [cropError, setCropError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [writeBlocked, setWriteBlocked] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadCrops() {
      setLoading(true);
      setCropError("");
      try {
        const response = await fetch(apiUrl("/api/crops"), {
          headers: { Accept: "application/json" }, cache: "no-store", redirect: "error",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) throw new Error();
        const result = cropsSchema.parse(await response.json());
        if (!controller.signal.aborted) setCrops(result.data.filter((crop) => crop.isActive !== false));
      } catch {
        if (!controller.signal.aborted) setCropError("Unable to load active crops. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadCrops();
    return () => controller.abort();
  }, [attempt]);

  const blocked = pending || Boolean(success) || uncertain || conflict || writeBlocked;
  const cropAvailable = crops.length > 0 || Boolean(batch);
  const update = (field: Field, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setError("");
  };
  const fieldProps = (field: Field) => ({
    id: `${id}-${field}`, name: field, value: values[field], required: true, disabled: blocked,
    "aria-invalid": Boolean(errors[field]), "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
    className: controlClass,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => update(field, event.target.value),
  });
  const fieldError = (field: Field) => errors[field] && <p id={`${id}-${field}-error`} className="mt-2 text-sm text-destructive">{errors[field]}</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || blocked || loading || cropError || !cropAvailable) return;
    const parsed = batch ? prepareHarvestUpdate(values, batch) : addHarvestSchema.safeParse(harvestInput(values));
    const nextErrors: Partial<Record<Field, string>> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
        if (!field) setError(issue.message);
      }
    }
    if ((!batch || values.cropId !== batch.cropId) && !crops.some((crop) => crop._id === values.cropId)) nextErrors.cropId = "Choose an active crop.";
    setErrors(nextErrors);
    const invalid = Object.keys(nextErrors)[0];
    if (invalid || !parsed.success) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${invalid}"]`)?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    setError("");
    let sent = false;
    let saved = false;
    try {
      const url = apiUrl(batch ? `/api/batches/${encodeURIComponent(batch._id)}` : "/api/batches");
      const token = await getAccessToken();
      sent = true;
      const response = await fetch(url, {
        method: batch ? "PATCH" : "POST", redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...parsed.data, ...(parsed.data.harvestDate !== undefined ? { harvestDate: `${parsed.data.harvestDate}T00:00:00+06:00` } : {}) }),
      });
      const body: unknown = await response.json().catch(() => null);
      const message = harvestResponseMessage(body);
      if (!response.ok) {
        if (editing) {
          if (response.status === 409) setConflict(true);
          if (response.status === 403 || response.status === 404) setWriteBlocked(true);
          const details = z.object({ errors: z.array(z.object({ path: z.string(), message: z.string() })) }).safeParse(body);
          if (details.success) {
            const fieldErrors: Partial<Record<Field, string>> = {};
            for (const issue of details.data.errors) {
              const field = issue.path.replace(/^body\./, "") as Field;
              if (Object.hasOwn(emptyHarvestValues, field)) fieldErrors[field] = issue.message;
            }
            setErrors(fieldErrors);
          }
          if (response.status >= 500) setUncertain(true);
          setError(message || (response.status === 401 ? "Your session expired. Log in again."
            : response.status === 403 ? "Only verified operators can edit this harvest."
            : response.status === 404 ? "This harvest was not found or is no longer owned by your account."
            : response.status === 409 ? "This harvest changed or can no longer be edited. Reload the harvest before trying again."
            : "Unable to save this harvest. Please check the fields and try again."));
          return;
        }
        if (response.status >= 500) setUncertain(true);
        setError(message || (response.status === 401 ? "Your session expired. Log in again."
          : response.status === 403 ? "Only verified operators can create harvests. Refresh your verification status."
          : response.status >= 500 ? "The service could not confirm creation. Check My harvests before creating another harvest."
          : response.status === 429 ? "Too many requests. Please wait before trying again."
          : "The service rejected this harvest. Check the fields and confirm the selected crop is still active."));
        return;
      }
      if (!harvestResponseSucceeded(body)) {
        const rejected = body && typeof body === "object" && "success" in body && body.success === false;
        if (!rejected) setUncertain(true);
        setError(message || (rejected ? "The service rejected this harvest. Please check the fields."
          : editing ? "The service returned an invalid response. Reload this harvest to check whether the update was saved."
          : "The service returned an invalid response. Check My harvests before creating another harvest."));
        return;
      }
      // The API confirmed the mutation; prevent duplicate submissions.
      saved = true;
      const successMessage = message || (editing ? "Harvest updated successfully." : "Harvest created successfully.");
      setSuccess(successMessage);
      const feedback = new URLSearchParams({ [editing ? "updated" : "created"]: crypto.randomUUID(), message: successMessage });
      router.replace(`/dashboard/operator/my-harvests?${feedback}`);
      // Clear route payloads; the mutation key also re-runs MyHarvests' client
      // fetch, whose state router.refresh() alone would preserve.
      router.refresh();
    } catch {
      if (sent) setUncertain(true);
      setError(sent ? (editing ? "Unable to confirm the update. Check My harvests or reload this harvest before trying again." : "Unable to confirm creation. Check My harvests before creating another harvest.") : "Unable to connect or obtain an access token. Please try again.");
    } finally {
      setPending(false);
      if (!saved) submitting.current = false;
    }
  }

  return <section className="space-y-6">
    <div><h1>{heading}</h1><p className="mt-2 text-sm text-muted-foreground">{editing ? "Update your open harvest. Only changed fields will be saved." : "Share your upcoming harvest. All fields are required."}</p></div>
    <form noValidate onSubmit={submit} aria-label={heading} aria-busy={pending} className="space-y-6 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-cropId`} className="text-sm font-medium">Crop</label>
          <select {...fieldProps("cropId")} disabled={blocked || loading || Boolean(cropError) || !cropAvailable}>
            <option value="">{loading ? "Loading active crops…" : "Choose a crop"}</option>
            {batch && !crops.some((crop) => crop._id === batch.cropId) && <option value={batch.cropId}>{batch.cropName} (current crop)</option>}
            {crops.map((crop) => <option key={crop._id} value={crop._id}>{crop.name}</option>)}
          </select>
          {loading && <p role="status" className="mt-2 text-sm text-muted-foreground">Loading active crops…</p>}
          {cropError && <div className="mt-2 space-y-2"><p role="alert" className="text-sm text-destructive">{cropError}</p><Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry crops</Button></div>}
          {!loading && !cropError && !cropAvailable && <p role="status" className="mt-2 text-sm text-muted-foreground">No active crops are available. Please try again later.</p>}
          {fieldError("cropId")}
        </div>
        <div><label htmlFor={`${id}-title`} className="text-sm font-medium">Title</label><input {...fieldProps("title")} maxLength={160} />{fieldError("title")}</div>
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-image`} className="text-sm font-medium">Image URL</label>
          <input {...fieldProps("image")} type="url" maxLength={500} placeholder="Enter image URL" />
          {fieldError("image")}
        </div>
        <div><label htmlFor={`${id}-district`} className="text-sm font-medium">District</label><select {...fieldProps("district")}><option value="">Choose a district</option>{BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}</select>{fieldError("district")}</div>
        <div><label htmlFor={`${id}-harvestDate`} className="text-sm font-medium">Harvest date (Asia/Dhaka)</label><input {...fieldProps("harvestDate")} type="date" min={nextDhakaDay()} /><p className="mt-2 text-sm text-muted-foreground">{editing ? "If changing the harvest date, choose a day after today in Bangladesh." : "Choose a day after today in Bangladesh."}</p>{fieldError("harvestDate")}</div>
        {numericFields.map((field) => <div key={field}>
          <label htmlFor={`${id}-${field}`} className="text-sm font-medium">{{ totalKg: "Total quantity (kg)", minOrderKg: "Minimum order (kg)", pricePerKg: "Price per kg (৳)", deliveryCharge: "Delivery charge (৳)" }[field]}</label>
          <input {...fieldProps(field)} type="number" min={field === "totalKg" || field === "minOrderKg" ? 1 : 0} step={field === "totalKg" || field === "minOrderKg" ? 1 : "any"} />
          {fieldError(field)}
        </div>)}
        <div className="sm:col-span-2"><label htmlFor={`${id}-description`} className="text-sm font-medium">Description</label><textarea {...fieldProps("description")} maxLength={2000} rows={5} />{fieldError("description")}</div>
      </div>
      {error && <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-sm text-destructive">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}
      </p>}
      {editing && (conflict || uncertain || writeBlocked) && <Button type="button" variant="outline" onClick={onReload}>Reload harvest</Button>}
      {success && <p role="status" className="flex items-start gap-2.5 rounded-xl border border-primary/15 bg-secondary/70 p-3.5 text-sm font-medium text-secondary-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />{success} Opening My harvests…
      </p>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" className="min-h-11" disabled={blocked || loading || Boolean(cropError) || !cropAvailable}>{pending ? (editing ? "Saving harvest…" : "Creating harvest…") : success ? (editing ? "Harvest updated" : "Harvest created") : editing ? "Save changes" : "Create harvest"}</Button>
        <Link href="/dashboard/operator/my-harvests" prefetch={false} className={editing ? buttonVariants({ variant: "outline", className: "min-h-11" }) : "inline-flex min-h-11 items-center text-primary underline"}>{editing ? "Cancel" : "My harvests"}</Link>
      </div>
    </form>
  </section>;
}
