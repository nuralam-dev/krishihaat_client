"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, Pencil, Plus, Sprout, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { BATCH_CATEGORIES } from "@/constants/batch-filters";
import { getAccessToken } from "@/lib/auth-client";
import {
  createAdminCrop, cropInputSchema, deleteAdminCrop, getAdminCrops, setAdminCropActive,
  updateAdminCrop, type AdminCrop,
} from "@/lib/admin-crops";
import { useDashboard } from "./DashboardGuard";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const controlClass = "form-control";
const actionClass = "min-h-11 gap-1.5 px-3";

type CropValues = { name: string; category: string; season: string; image: string; description: string };
type FieldErrors = Partial<Record<keyof CropValues, string>>;

const emptyValues: CropValues = { name: "", category: "", season: "", image: "", description: "" };

function messageOf(reason: unknown, fallback: string): string {
  if (reason instanceof TypeError || (reason instanceof Error && reason.name === "TimeoutError")) {
    return "Unable to reach the crop service. Check your connection and retry.";
  }
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

function CropThumb({ crop }: { crop: AdminCrop }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeImage = /^https?:\/\//i.test(crop.image) || (crop.image.startsWith("/") && !crop.image.startsWith("//"));
  return (
    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-primary">
      {safeImage && failedSrc !== crop.image ? (
        // Crop images come from arbitrary origins; native images allow these without an origin allowlist.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={crop.image} alt="" width={48} height={48} loading="lazy" onError={() => setFailedSrc(crop.image)} className="size-full object-cover" />
      ) : <Sprout aria-hidden="true" className="size-5" />}
    </div>
  );
}

export function ManageCrops() {
  const { profile } = useDashboard();
  if (profile.role !== "admin") {
    return (
      <section className="space-y-4 rounded-2xl border bg-card p-6">
        <h1>Manage Crops</h1>
        <p role="alert" className="text-muted-foreground">Crop management is available to admin accounts only.</p>
      </section>
    );
  }
  return <CropManager key={profile.email} />;
}

function CropManager() {
  const [crops, setCrops] = useState<AdminCrop[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadedAttempt, setLoadedAttempt] = useState<number | null>(null);
  const [success, setSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  const [mode, setMode] = useState<"closed" | "create" | "edit">("closed");
  const [editing, setEditing] = useState<AdminCrop | null>(null);
  const [values, setValues] = useState<CropValues>(emptyValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const toggleLock = useRef<string | null>(null);

  const [deleting, setDeleting] = useState<AdminCrop | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoadError("");
      try {
        const token = await getAccessToken();
        const data = await getAdminCrops(token, controller.signal);
        if (!controller.signal.aborted) {
          setCrops(data);
          setLoadedAttempt(attempt);
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          const message = messageOf(reason, "Unable to load crops. Please retry.");
          setLoadError(message);
          toast.error(message);
          setLoadedAttempt(attempt);
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (mode !== "closed") nameInputRef.current?.focus();
  }, [mode, editing?._id]);

  function openCreate() {
    setMode("create");
    setEditing(null);
    setValues(emptyValues);
    setFieldErrors({});
    setFormError("");
    setSuccess("");
    setActionError("");
  }

  function openEdit(crop: AdminCrop) {
    setMode("edit");
    setEditing(crop);
    setValues({ name: crop.name, category: crop.category, season: crop.season, image: crop.image, description: crop.description });
    setFieldErrors({});
    setFormError("");
    setSuccess("");
    setActionError("");
  }

  function closeForm() {
    if (submitting) return;
    setMode("closed");
    setEditing(null);
    setValues(emptyValues);
    setFieldErrors({});
    setFormError("");
  }

  function update(field: keyof CropValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    setFormError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLock.current || mode === "closed") return;
    const parsed = cropInputSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof CropValues;
        if (field && !next[field]) next[field] = field === "category" ? "Choose a crop category." : issue.message;
      }
      setFieldErrors(next);
      const first = (Object.keys(next) as (keyof CropValues)[])[0];
      if (first) event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    setFormError("");
    try {
      const token = await getAccessToken();
      const saved = mode === "create"
        ? await createAdminCrop(parsed.data, token)
        : await updateAdminCrop(editing!._id, parsed.data, token);
      setCrops((previous) => {
        const list = previous ?? [];
        return mode === "create" ? [...list, saved] : list.map((crop) => (crop._id === saved._id ? saved : crop));
      });
      const message = mode === "create"
        ? `“${saved.name}” was added to the crop catalogue.`
        : `“${saved.name}” was updated.`;
      setSuccess(message);
      toast.success(message);
      setMode("closed");
      setEditing(null);
      setValues(emptyValues);
      setFieldErrors({});
    } catch (reason) {
      const message = messageOf(reason, "Unable to save the crop. Please try again.");
      if (/name already exists/i.test(message)) setFieldErrors({ name: message });
      else setFormError(message);
      toast.error(message);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  async function toggleActive(crop: AdminCrop) {
    if (toggleLock.current) return;
    toggleLock.current = crop._id;
    setTogglingId(crop._id);
    setSuccess("");
    setActionError("");
    try {
      const token = await getAccessToken();
      const updated = await setAdminCropActive(crop._id, !crop.isActive, token);
      setCrops((previous) => (previous ?? []).map((item) => (item._id === updated._id ? updated : item)));
      const message = `“${updated.name}” is now ${updated.isActive ? "active" : "inactive"}.`;
      setSuccess(message);
      toast.success(message);
    } catch (reason) {
      const message = messageOf(reason, "Unable to change the crop status. Refresh the list and try again.");
      setActionError(message);
      toast.error(message);
    } finally {
      toggleLock.current = null;
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting || deletePending) return;
    setDeletePending(true);
    setDeleteError("");
    try {
      const token = await getAccessToken();
      const message = await deleteAdminCrop(deleting._id, token);
      setCrops((previous) => (previous ?? []).filter((crop) => crop._id !== deleting._id));
      setSuccess(message);
      toast.success(message);
      setDeleting(null);
    } catch (reason) {
      // 409 (referenced by a batch) surfaces the server message inside the dialog.
      const message = messageOf(reason, "Unable to delete this crop. Refresh the list and try again.");
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeletePending(false);
    }
  }

  const loading = crops === null && loadedAttempt !== attempt;
  const refreshing = loadedAttempt !== null && loadedAttempt !== attempt;
  const formOpen = mode !== "closed";
  const busy = submitting || Boolean(togglingId) || deletePending;
  const rowActionsDisabled = busy || formOpen || refreshing;

  return (
    <section aria-labelledby="manage-crops-title" className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 id="manage-crops-title">Manage Crops</h1>
          <p className="mt-2 text-sm text-muted-foreground">Maintain the crop catalogue buyers and operators choose from.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="outline" className="min-h-11" disabled={loading || refreshing || formOpen || busy} onClick={() => setAttempt((value) => value + 1)}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          <Button type="button" className="min-h-11 gap-2" disabled={formOpen || loading || refreshing || busy} onClick={openCreate}>
            <Plus className="size-4" aria-hidden="true" /> Add crop
          </Button>
        </div>
      </div>

      {success && <p role="status" className="flex items-start gap-2.5 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {success}
      </p>}
      {actionError && <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {actionError}
      </div>}

      {formOpen && (
        <form onSubmit={submit} noValidate aria-labelledby="crop-form-title" className="rounded-2xl border bg-card p-4 text-card-foreground sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="crop-form-title" className="text-base font-semibold tracking-tight sm:text-lg">{mode === "create" ? "Add crop" : `Edit ${editing?.name ?? "crop"}`}</h2>
            <Button type="button" variant="ghost" className="min-h-11" disabled={submitting} onClick={closeForm}>Cancel</Button>
          </div>
          {formError && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{formError}</p>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="crop-name" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Name</label>
              <input ref={nameInputRef} id="crop-name" name="name" type="text" required value={values.name} disabled={submitting}
                aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "crop-name-error" : undefined}
                className={controlClass} onChange={(event) => update("name", event.target.value)} />
              {fieldErrors.name && <p id="crop-name-error" className="mt-2 text-sm text-destructive">{fieldErrors.name}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="crop-category" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Category</label>
              <select id="crop-category" name="category" required value={values.category} disabled={submitting}
                aria-invalid={Boolean(fieldErrors.category)} aria-describedby={fieldErrors.category ? "crop-category-error" : undefined}
                className={controlClass} onChange={(event) => update("category", event.target.value)}>
                <option value="">Choose a category</option>
                {BATCH_CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              {fieldErrors.category && <p id="crop-category-error" className="mt-2 text-sm text-destructive">{fieldErrors.category}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="crop-season" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Season</label>
              <input id="crop-season" name="season" type="text" required value={values.season} disabled={submitting}
                aria-invalid={Boolean(fieldErrors.season)} aria-describedby={fieldErrors.season ? "crop-season-error" : undefined}
                className={controlClass} onChange={(event) => update("season", event.target.value)} />
              {fieldErrors.season && <p id="crop-season-error" className="mt-2 text-sm text-destructive">{fieldErrors.season}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="crop-image" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Image URL</label>
              <input id="crop-image" name="image" type="url" required value={values.image} disabled={submitting}
                placeholder="https://example.com/crop.jpg"
                aria-invalid={Boolean(fieldErrors.image)} aria-describedby={fieldErrors.image ? "crop-image-error" : undefined}
                className={controlClass} onChange={(event) => update("image", event.target.value)} />
              {fieldErrors.image && <p id="crop-image-error" className="mt-2 text-sm text-destructive">{fieldErrors.image}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="crop-description" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Description</label>
              <textarea id="crop-description" name="description" required rows={3} value={values.description} disabled={submitting}
                aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "crop-description-error" : undefined}
                className={controlClass} onChange={(event) => update("description", event.target.value)} />
              {fieldErrors.description && <p id="crop-description-error" className="mt-2 text-sm text-destructive">{fieldErrors.description}</p>}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="submit" className="min-h-11" disabled={submitting}>{submitting ? "Saving…" : mode === "create" ? "Add crop" : "Save changes"}</Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={submitting} onClick={closeForm}>Cancel</Button>
          </div>
        </form>
      )}

      {loading ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading crops…</span>
          <div aria-hidden="true" className="h-3 w-40 max-w-full rounded-md bg-muted motion-safe:animate-pulse" />
          {Array.from({ length: 4 }, (_, index) => <div key={index} aria-hidden="true" className="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />)}
        </div>
      ) : loadError && loadedAttempt === attempt ? (
        <div role="alert" className="flex flex-col gap-4 rounded-2xl border border-destructive/20 bg-destructive/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-foreground">Unable to load crops</p>
              <p className="mt-1 break-words text-sm text-muted-foreground">{loadError}</p>
            </div>
          </div>
          <Button type="button" className="min-h-11 shrink-0" disabled={refreshing || busy || formOpen} onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
        </div>
      ) : crops && crops.length === 0 ? (
        <EmptyState icon={Sprout} title="No crops yet" description="Add the first crop so operators can publish harvest batches against it."
          action={<Button type="button" className="min-h-11 gap-2" disabled={formOpen || refreshing || busy} onClick={openCreate}>
            <Plus className="size-4" aria-hidden="true" /> Add crop
          </Button>} />
      ) : crops && (
        <>
          <p className="text-sm text-muted-foreground">{crops.length} {crops.length === 1 ? "crop" : "crops"} in the catalogue</p>
          <ul role="list" aria-label="Crop catalogue" className="grid gap-3 lg:hidden">
            {crops.map((crop) => (
              <li key={crop._id} className="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground">
                <div className="flex min-w-0 items-center gap-3">
                  <CropThumb crop={crop} />
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold">{crop.name}</p>
                    <p className="mt-0.5 break-words text-xs text-muted-foreground">{crop.category} · {crop.season}</p>
                  </div>
                  <span className="ml-auto shrink-0"><StatusBadge value={crop.isActive ? "active" : "inactive"} /></span>
                </div>
                <p className="mt-3 break-words text-xs text-muted-foreground">{crop.description}</p>
                <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                  <Button type="button" variant="outline" className={actionClass} disabled={rowActionsDisabled} aria-label={`Edit ${crop.name}`} onClick={() => openEdit(crop)}>
                    <Pencil className="size-3.5" aria-hidden="true" /> Edit
                  </Button>
                  <Button type="button" variant="outline" className={actionClass} disabled={rowActionsDisabled} aria-label={`${crop.isActive ? "Deactivate" : "Activate"} ${crop.name}`} onClick={() => void toggleActive(crop)}>
                    {togglingId === crop._id ? "Updating…" : crop.isActive ? "Deactivate" : "Activate"}
                  </Button>
                  <Button type="button" variant="destructive" className={actionClass} disabled={rowActionsDisabled} aria-label={`Delete ${crop.name}`} onClick={() => { setDeleteError(""); setDeleting(crop); }}>
                    <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="table-panel hidden lg:block">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <caption className="sr-only">Crop catalogue</caption>
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>{["Crop", "Category", "Season", "Status", "Actions"].map((heading) => (
                  <th key={heading} scope="col" className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide">{heading}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y">
                {crops.map((crop) => (
                  <tr key={crop._id} className="motion-safe:transition-colors hover:bg-secondary/50">
                    <td className="px-4 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <CropThumb crop={crop} />
                        <div className="min-w-0">
                          <p className="break-words font-medium">{crop.name}</p>
                          <p className="mt-0.5 break-words text-xs text-muted-foreground">{date.format(new Date(crop.createdAt))}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">{crop.category}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">{crop.season}</td>
                    <td className="px-4 py-3.5"><StatusBadge value={crop.isActive ? "active" : "inactive"} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" className={actionClass} disabled={rowActionsDisabled} aria-label={`Edit ${crop.name}`} onClick={() => openEdit(crop)}>
                          <Pencil className="size-3.5" aria-hidden="true" /> Edit
                        </Button>
                        <Button type="button" variant="outline" className={actionClass} disabled={rowActionsDisabled} aria-label={`${crop.isActive ? "Deactivate" : "Activate"} ${crop.name}`} onClick={() => void toggleActive(crop)}>
                          {togglingId === crop._id ? "Updating…" : crop.isActive ? "Deactivate" : "Activate"}
                        </Button>
                        <Button type="button" variant="destructive" className={actionClass} disabled={rowActionsDisabled} aria-label={`Delete ${crop.name}`} onClick={() => { setDeleteError(""); setDeleting(crop); }}>
                          <Trash2 className="size-3.5" aria-hidden="true" /> Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {deleting && (
        <ConfirmationDialog
          title={`Delete “${deleting.name}”?`}
          description={<>This permanently removes <strong>{deleting.name}</strong> from the crop catalogue. Crops referenced by a harvest batch cannot be deleted.</>}
          pending={deletePending}
          error={deleteError}
          destructive
          confirmLabel="Delete crop"
          pendingLabel="Deleting…"
          onClose={() => { if (!deletePending) { setDeleting(null); setDeleteError(""); } }}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </section>
  );
}
