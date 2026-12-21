"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { UserRound } from "lucide-react";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getAccessToken, updateSessionProfile } from "@/lib/auth-client";
import { harvestApiUrl } from "@/lib/harvest-api";
import { harvestResponseMessage } from "@/lib/harvest-response";
import { Button } from "@/components/ui/button";
import { profileResponseSchema, useDashboard } from "./DashboardGuard";

const control = "form-control mt-2";
function safeImageUrl(value: string) {
  return /^https?:\/\//i.test(value) || (value.startsWith("/") && !value.startsWith("//"));
}

function httpsImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const uploadResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({ url: z.string().trim().min(1).max(500).refine(safeImageUrl) }),
});

// Mirrors the server's upload limits: JPEG/PNG/WebP signatures and 5 MB.
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function uploadErrorMessage(status: number, body: unknown): string {
  const message = harvestResponseMessage(body);
  if (message) return message;
  if (status === 401) return "Your session expired. Log in again and retry.";
  if (status === 413) return "Photos must be 5 MB or smaller.";
  if (status === 400) return "Photos must be JPEG, PNG or WebP.";
  if (status === 503) return "Photo upload is not configured.";
  return "Unable to upload your photo. Please try again.";
}

export function Profile() {
  const id = useId();
  const { profile, updateProfile } = useDashboard();
  const lock = useRef(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [district, setDistrict] = useState(profile.district);
  const [address, setAddress] = useState(profile.address);
  const [farmName, setFarmName] = useState(profile.farmName);
  const [image, setImage] = useState(profile.image ?? "");
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [failedPreviewSrc, setFailedPreviewSrc] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "uploading" | "saving">("idle");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef("");

  const loading = stage !== "idle";
  const trimmedImage = image.trim();
  const showPhoto = safeImageUrl(trimmedImage) && failedImageSrc !== trimmedImage;
  const showPreview = Boolean(photoPreview) && failedPreviewSrc !== photoPreview;

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function clearPhotoFile() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setPhotoPreview("");
    setPhotoFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setError("");
    if (!file) {
      clearPhotoFile();
      return;
    }
    if (!PHOTO_TYPES.includes(file.type)) {
      clearPhotoFile();
      setError("Choose a JPEG, PNG or WebP photo.");
      toast.error("Choose a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      clearPhotoFile();
      setError("Photos must be 5 MB or smaller.");
      toast.error("Photos must be 5 MB or smaller.");
      return;
    }
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(file);
    setPhotoPreview(previewRef.current);
    setPhotoFile(file);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const nameValue = name.trim();
    const phoneValue = phone.trim();
    const addressValue = address.trim();
    const farmValue = farmName.trim();
    if (!photoFile && trimmedImage && trimmedImage !== (profile.image ?? "")
      && (!httpsImageUrl(trimmedImage) || trimmedImage.length > 500)) {
      const message = "Enter a valid HTTPS photo URL, up to 500 characters, without credentials.";
      setError(message);
      toast.error(message);
      return;
    }
    if (!nameValue || nameValue.length > 120
      || (phoneValue && !/^(?:\+?88)?01[3-9]\d{8}$/.test(phoneValue))
      || (district && !BANGLADESH_DISTRICTS.includes(district as typeof BANGLADESH_DISTRICTS[number]))
      || addressValue.length > 300
      || (profile.role === "operator" && farmValue.length > 120)) {
      setError("Check your name, phone, district, address, photo link and farm name.");
      toast.error("Check your name, phone, district, address, photo link and farm name.");
      return;
    }
    lock.current = true;
    setError("");
    setStage(photoFile ? "uploading" : "saving");
    try {
      const token = await getAccessToken();
      // A chosen file uploads first; its URL then replaces any photo link.
      let imageUrl = trimmedImage;
      if (photoFile) {
        setStage("uploading");
        const form = new FormData();
        form.set("image", photoFile);
        const upload = await fetch(harvestApiUrl("/api/uploads/profile-image"), { method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, body: form, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) });
        const uploadBody: unknown = await upload.json().catch(() => null);
        if (!upload.ok) throw new Error(uploadErrorMessage(upload.status, uploadBody));
        const uploaded = uploadResponseSchema.safeParse(uploadBody);
        if (!uploaded.success) throw new Error("The photo was uploaded, but the response could not be read. Retry the save.");
        imageUrl = uploaded.data.data.url;
      }
      setStage("saving");
      const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
      if (!baseUrl) throw new Error();
      const base = new URL(baseUrl);
      if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error();
      // Only send fields with a value: empty district/farm/photo would be
      // rejected by the API instead of clearing the stored value.
      const body: Record<string, string> = { name: nameValue, phone: phoneValue, address: addressValue };
      if (district) body.district = district;
      if (imageUrl) body.image = imageUrl;
      if (profile.role === "operator" && farmValue) body.farmName = farmValue;
      const response = await fetch(new URL("/api/users/me", base), { method: "PATCH", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) });
      const responseBody: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(harvestResponseMessage(responseBody) || (response.status === 401 ? "Your session expired. Log in again and retry." : response.status === 400 ? "Some profile details were rejected. Check the fields and retry." : "Unable to update your profile. Please try again."));
      const result = profileResponseSchema.safeParse(responseBody);
      if (!result.success || result.data.data.id !== profile.id) throw new Error("The profile was updated, but the response could not be read. Refresh your profile.");
      setName(result.data.data.name);
      setPhone(result.data.data.phone);
      setDistrict(result.data.data.district);
      setAddress(result.data.data.address);
      setFarmName(result.data.data.farmName);
      setImage(result.data.data.image ?? "");
      setFailedImageSrc(null);
      // The saved URL now lives in the profile; drop the pending file.
      clearPhotoFile();
      // Apply only the confirmed API response without unmounting the dashboard.
      updateProfile(result.data.data);
      updateSessionProfile(result.data.data);
      toast.success("Profile updated successfully.");
    } catch (reason) {
      const message = reason instanceof Error && reason.message ? reason.message : "Unable to connect to the profile service. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      lock.current = false;
      setStage("idle");
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-6 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
      <div><h1 id={`${id}-title`}>Profile</h1><p className="mt-2 text-sm text-muted-foreground">Review and update your account details.</p></div>
      <form onSubmit={submit} noValidate aria-busy={loading} className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-primary ring-2 ring-primary/15">
            {showPreview
              // Pending upload preview generated locally from the chosen file.
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={photoPreview} alt="" width={64} height={64} onError={() => setFailedPreviewSrc(photoPreview)} className="size-full object-cover" />
              : showPhoto
              // Profile photos come from arbitrary origins; native images allow these without an origin allowlist.
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={trimmedImage} alt="" width={64} height={64} onError={() => setFailedImageSrc(trimmedImage)} className="size-full object-cover" />
              : <UserRound className="size-7" />}
          </span>
          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <label htmlFor={`${id}-image`} className="text-sm font-medium">Photo</label>
              <input id={`${id}-image`} type="url" value={image} maxLength={500} disabled={loading} placeholder="https://example.com/photo.jpg"
                aria-describedby={`${id}-image-hint`} onChange={(event) => { setImage(event.target.value); setFailedImageSrc(null); }} className={control} />
              <p id={`${id}-image-hint`} className="mt-1 text-sm text-muted-foreground">Use an HTTPS image URL. Clearing the field keeps your current photo.</p>
            </div>
            <div>
              <label htmlFor={`${id}-photo-file`} className="text-sm font-medium">Upload photo</label>
              <input id={`${id}-photo-file`} ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" disabled={loading}
                aria-describedby={`${id}-photo-file-hint`} onChange={onPhotoChange}
                className="mt-2 block w-full cursor-pointer rounded-lg border border-input bg-background text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-input file:bg-secondary file:px-4 file:py-2 file:text-sm file:font-medium hover:file:bg-secondary/70" />
              <p id={`${id}-photo-file-hint`} className="mt-1 text-sm text-muted-foreground">JPEG, PNG or WebP, up to 5 MB. An uploaded photo replaces the link.</p>
            </div>
          </div>
        </div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-name`}>Name</label><input id={`${id}-name`} value={name} maxLength={120} required disabled={loading} onChange={(e) => setName(e.target.value)} className={control} /></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-email`}>Email</label><input id={`${id}-email`} value={profile.email} readOnly aria-readonly="true" className={control} /></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-phone`}>Phone</label><input id={`${id}-phone`} value={phone} autoComplete="tel" aria-describedby={`${id}-phone-hint`} disabled={loading} onChange={(e) => setPhone(e.target.value)} className={control} /><p id={`${id}-phone-hint`} className="mt-1 text-sm text-muted-foreground">Leave blank if you do not have a phone number.</p></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-district`}>District</label><select id={`${id}-district`} value={district} autoComplete="address-level2" disabled={loading} onChange={(e) => setDistrict(e.target.value)} className={control}><option value="">Choose a district</option>{BANGLADESH_DISTRICTS.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="text-sm font-medium" htmlFor={`${id}-address`}>Address</label><textarea id={`${id}-address`} value={address} maxLength={300} autoComplete="street-address" rows={3} disabled={loading} onChange={(e) => setAddress(e.target.value)} className={control} /></div>
        {profile.role === "operator" && <div><label className="text-sm font-medium" htmlFor={`${id}-farm`}>Farm name</label><input id={`${id}-farm`} value={farmName} maxLength={120} disabled={loading} onChange={(e) => setFarmName(e.target.value)} className={control} /></div>}
        <div><span className="block text-sm font-medium">Verification status</span><p className="mt-2 min-h-11 rounded-xl border border-primary/10 bg-secondary/60 px-3 py-2">{profile.isVerified ? "Verified" : "Not verified"}</p></div>
        <div><span className="block text-sm font-medium">Role</span><p className="mt-2 min-h-11 rounded-xl border border-primary/10 bg-secondary/60 px-3 py-2 capitalize">{profile.role}</p></div>
        {error && <p role="alert" className="sm:col-span-2 rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-destructive">{error}</p>}
        <div className="sm:col-span-2"><Button type="submit" disabled={loading} className="min-h-11">{stage === "uploading" ? "Uploading photo…" : stage === "saving" ? "Saving profile…" : "Save changes"}</Button></div>
      </form>
    </section>
  );
}
