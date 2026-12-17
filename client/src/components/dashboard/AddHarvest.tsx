"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { BatchImage } from "@/components/batch/BatchCard";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getAccessToken } from "@/lib/auth-client";
import { addHarvestSchema, nextDhakaDay } from "@/lib/add-harvest";
import { approvedHarvestImage } from "@/lib/harvest-image";
import { useDashboard } from "./DashboardGuard";

const cropsSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string().regex(/^[0-9a-f]{24}$/), name: z.string().min(1), isActive: z.boolean().optional(),
  })),
});
type Crop = z.infer<typeof cropsSchema>["data"][number];
const initialValues = { cropId: "", title: "", image: "", district: "", harvestDate: "", totalKg: "", minOrderKg: "", pricePerKg: "", deliveryCharge: "", description: "" };
type Field = keyof typeof initialValues;
const numericFields = ["totalKg", "minOrderKg", "pricePerKg", "deliveryCharge"] as const;
const controlClass = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground aria-invalid:border-destructive disabled:opacity-60";

function apiUrl(path: string) {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
  if (!configured) throw new Error("The service is not configured.");
  const base = new URL(configured);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error("Invalid service configuration.");
  return new URL(path, base.origin);
}

export function AddHarvest() {
  const { profile, refreshProfile } = useDashboard();
  if (profile.role !== "operator" || !profile.isVerified) {
    return <section className="space-y-4 rounded-2xl border bg-card p-6">
      <h1>Add harvest</h1>
      <p role="alert">Only verified operators can add harvests. Your account must be verified by an admin.</p>
      {profile.role === "operator" && <Button variant="outline" onClick={refreshProfile}>Refresh verification status</Button>}
    </section>;
  }
  return <AddHarvestForm />;
}

function AddHarvestForm() {
  const id = useId();
  const router = useRouter();
  const submitting = useRef(false);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [crops, setCrops] = useState<Crop[]>([]);
  const [loading, setLoading] = useState(true);
  const [cropError, setCropError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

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

  const blocked = pending || success || uncertain;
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
    if (submitting.current || blocked || loading || cropError || !crops.length) return;
    const parsed = addHarvestSchema.safeParse({
      ...values,
      ...Object.fromEntries(numericFields.map((field) => [field, values[field].trim() ? Number(values[field]) : NaN])),
    });
    const nextErrors: Partial<Record<Field, string>> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      }
    }
    if (!crops.some((crop) => crop._id === values.cropId)) nextErrors.cropId = "Choose an active crop.";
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
    let created = false;
    try {
      const url = apiUrl("/api/batches");
      const token = await getAccessToken();
      sent = true;
      const response = await fetch(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...parsed.data, harvestDate: `${parsed.data.harvestDate}T00:00:00+06:00` }),
      });
      if (!response.ok) {
        if (response.status >= 500) setUncertain(true);
        setError(response.status === 401 ? "Your session expired. Log in again."
          : response.status === 403 ? "Only verified operators can create harvests. Refresh your verification status."
          : response.status >= 500 ? "The service could not confirm creation. Check My harvests before creating another harvest."
          : response.status === 429 ? "Too many requests. Please wait before trying again."
          : "The service rejected this harvest. Check the fields and confirm the selected crop is still active.");
        return;
      }
      // A successful HTTP response confirms creation; do not retry a completed POST.
      created = true;
      setSuccess(true);
      router.replace("/dashboard/operator/my-harvests");
    } catch {
      if (sent) setUncertain(true);
      setError(sent ? "Unable to confirm creation. Check My harvests before creating another harvest." : "Unable to connect or obtain an access token. Please try again.");
    } finally {
      setPending(false);
      if (!created) submitting.current = false;
    }
  }

  return <section className="space-y-6">
    <div><h1>Add harvest</h1><p className="mt-2 text-muted-foreground">Share your upcoming harvest. All fields are required.</p></div>
    <form noValidate onSubmit={submit} aria-label="Add harvest" aria-busy={pending} className="space-y-6 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-cropId`} className="text-sm font-medium">Crop</label>
          <select {...fieldProps("cropId")} disabled={blocked || loading || Boolean(cropError) || !crops.length}>
            <option value="">{loading ? "Loading active crops…" : "Choose a crop"}</option>
            {crops.map((crop) => <option key={crop._id} value={crop._id}>{crop.name}</option>)}
          </select>
          {loading && <p role="status" className="mt-2 text-sm text-muted-foreground">Loading active crops…</p>}
          {cropError && <div className="mt-2 space-y-2"><p role="alert" className="text-sm text-destructive">{cropError}</p><Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry crops</Button></div>}
          {!loading && !cropError && !crops.length && <p role="status" className="mt-2 text-sm text-muted-foreground">No active crops are available. Please try again later.</p>}
          {fieldError("cropId")}
        </div>
        <div><label htmlFor={`${id}-title`} className="text-sm font-medium">Title</label><input {...fieldProps("title")} maxLength={160} />{fieldError("title")}</div>
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-image`} className="text-sm font-medium">Image HTTPS URL</label>
          <input {...fieldProps("image")} type="url" maxLength={500} placeholder="https://i.ibb.co/…/harvest.jpg" aria-describedby={`${id}-image-hint${errors.image ? ` ${id}-image-error` : ""}`} />
          <p id={`${id}-image-hint`} className="mt-2 text-sm text-muted-foreground">Use i.ibb.co (without query parameters), or the approved placehold.co/600x400/png URL.</p>
          {fieldError("image")}
          <div className="mt-3 max-w-sm overflow-hidden rounded-xl border"><BatchImage key={values.image.trim()} src={approvedHarvestImage(values.image)} cropName={values.title.trim() || "Harvest preview"} sizes="(max-width: 640px) 100vw, 384px" /></div>
        </div>
        <div><label htmlFor={`${id}-district`} className="text-sm font-medium">District</label><select {...fieldProps("district")}><option value="">Choose a district</option>{BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}</select>{fieldError("district")}</div>
        <div><label htmlFor={`${id}-harvestDate`} className="text-sm font-medium">Harvest date (Asia/Dhaka)</label><input {...fieldProps("harvestDate")} type="date" min={nextDhakaDay()} /><p className="mt-2 text-sm text-muted-foreground">Choose a day after today in Bangladesh.</p>{fieldError("harvestDate")}</div>
        {numericFields.map((field) => <div key={field}>
          <label htmlFor={`${id}-${field}`} className="text-sm font-medium">{{ totalKg: "Total quantity (kg)", minOrderKg: "Minimum order (kg)", pricePerKg: "Price per kg (৳)", deliveryCharge: "Delivery charge (৳)" }[field]}</label>
          <input {...fieldProps(field)} type="number" min={field === "totalKg" || field === "minOrderKg" ? 1 : 0} step={field === "totalKg" || field === "minOrderKg" ? 1 : "any"} />
          {fieldError(field)}
        </div>)}
        <div className="sm:col-span-2"><label htmlFor={`${id}-description`} className="text-sm font-medium">Description</label><textarea {...fieldProps("description")} maxLength={2000} rows={5} />{fieldError("description")}</div>
      </div>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="rounded-lg bg-secondary p-3 text-secondary-foreground">Harvest created. Opening My harvests…</p>}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" className="min-h-11" disabled={blocked || loading || Boolean(cropError) || !crops.length}>{pending ? "Creating harvest…" : success ? "Harvest created" : "Create harvest"}</Button>
        <Link href="/dashboard/operator/my-harvests" prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">My harvests</Link>
      </div>
    </form>
  </section>;
}
