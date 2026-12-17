"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getAccessToken } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { useDashboard } from "./DashboardGuard";

const control = "form-control mt-2";
const responseSchema = z.object({ success: z.literal(true), data: z.object({ name: z.string(), phone: z.string(), district: z.string(), address: z.string(), farmName: z.string() }) });

export function Profile() {
  const id = useId();
  const { profile, refreshProfile } = useDashboard();
  const lock = useRef(false);
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [farmName, setFarmName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const nameValue = name.trim();
    const phoneValue = phone.trim();
    const addressValue = address.trim();
    const farmValue = farmName.trim();
    if (!nameValue || nameValue.length > 100 || (phoneValue && !/^(?:\+?88)?01[3-9]\d{8}$/.test(phoneValue)) || (district && !BANGLADESH_DISTRICTS.includes(district as typeof BANGLADESH_DISTRICTS[number])) || addressValue.length > 500 || (profile.role === "operator" && farmValue.length > 120)) {
      setError("Check your name, phone, district, address, and farm name.");
      setSuccess("");
      return;
    }
    lock.current = true;
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const token = await getAccessToken();
      const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
      if (!baseUrl) throw new Error();
      const base = new URL(baseUrl);
      if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error();
      const body = { name: nameValue, phone: phoneValue, district, address: addressValue, ...(profile.role === "operator" ? { farmName: farmValue } : {}) };
      const response = await fetch(new URL("/api/users/me", base), { method: "PATCH", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(response.status === 401 ? "Your session expired. Log in again and retry." : response.status === 400 ? "Some profile details were rejected. Check the fields and retry." : "Unable to update your profile. Please try again.");
      const result = responseSchema.safeParse(await response.json());
      if (!result.success) throw new Error("The profile was updated, but the response could not be read. Refresh your profile.");
      setName(result.data.data.name);
      setPhone(result.data.data.phone);
      setDistrict(result.data.data.district);
      setAddress(result.data.data.address);
      setFarmName(result.data.data.farmName);
      setSuccess("Profile updated successfully.");
      refreshProfile();
    } catch (reason) {
      setError(reason instanceof Error && reason.message ? reason.message : "Unable to connect to the profile service. Please try again.");
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-6 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
      <div><h1 id={`${id}-title`}>Profile</h1><p className="mt-2 text-sm text-muted-foreground">Review and update your account details.</p></div>
      <form onSubmit={submit} aria-busy={loading} className="grid gap-5 sm:grid-cols-2">
        <div><label className="text-sm font-medium" htmlFor={`${id}-name`}>Name</label><input id={`${id}-name`} value={name} maxLength={100} required disabled={loading} onChange={(e) => setName(e.target.value)} className={control} /></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-email`}>Email</label><input id={`${id}-email`} value={profile.email} readOnly aria-readonly="true" className={control} /></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-phone`}>Phone</label><input id={`${id}-phone`} value={phone} autoComplete="tel" aria-describedby={`${id}-phone-hint`} disabled={loading} onChange={(e) => setPhone(e.target.value)} className={control} /><p id={`${id}-phone-hint`} className="mt-1 text-sm text-muted-foreground">Leave blank if you do not have a phone number.</p></div>
        <div><label className="text-sm font-medium" htmlFor={`${id}-district`}>District</label><select id={`${id}-district`} value={district} autoComplete="address-level2" disabled={loading} onChange={(e) => setDistrict(e.target.value)} className={control}><option value="">Choose a district</option>{BANGLADESH_DISTRICTS.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="text-sm font-medium" htmlFor={`${id}-address`}>Address</label><textarea id={`${id}-address`} value={address} maxLength={500} autoComplete="street-address" rows={3} disabled={loading} onChange={(e) => setAddress(e.target.value)} className={control} /></div>
        {profile.role === "operator" && <><div><label className="text-sm font-medium" htmlFor={`${id}-farm`}>Farm name</label><input id={`${id}-farm`} value={farmName} maxLength={120} disabled={loading} onChange={(e) => setFarmName(e.target.value)} className={control} /></div><div><span className="block text-sm font-medium">Verification status</span><p className="mt-2 min-h-11 rounded-xl border border-primary/10 bg-secondary/60 px-3 py-2">{profile.isVerified ? "Verified" : "Not verified"}</p></div></>}
        <div><span className="block text-sm font-medium">Role</span><p className="mt-2 min-h-11 rounded-xl border border-primary/10 bg-secondary/60 px-3 py-2 capitalize">{profile.role}</p></div>
        {error && <p role="alert" className="sm:col-span-2 rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-destructive">{error}</p>}
        {success && <p role="status" className="sm:col-span-2 rounded-xl border border-primary/10 bg-secondary/60 p-3 text-secondary-foreground">{success}</p>}
        <div className="sm:col-span-2"><Button type="submit" disabled={loading} className="min-h-11">{loading ? "Saving profile…" : "Save changes"}</Button></div>
      </form>
    </section>
  );
}
