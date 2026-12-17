"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth-client";
import { BatchImage } from "@/components/batch/BatchCard";
import { Button } from "@/components/ui/button";

const resultSchema = z.object({
  success: z.literal(true),
  data: z.array(z.object({
    _id: z.string(), title: z.string(), cropName: z.string(), image: z.string().nullable(),
    harvestDate: z.string(), totalKg: z.number(), availableKg: z.number(),
    pricePerKg: z.number(), status: z.string(),
  })),
  meta: z.object({ page: z.number().int().positive(), limit: z.number().int().positive(), total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative() }),
});
type Result = z.infer<typeof resultSchema>;
const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const number = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

function Skeleton() {
  return <div role="status" aria-label="Loading harvests" className="space-y-3"><span className="sr-only">Loading harvests…</span>{Array.from({ length: 5 }, (_, i) => <div key={`harvest-skeleton-${i}`} aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-muted" />)}</div>;
}

export function MyHarvests() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const rawPage = search.get("page") ?? "1";
  const page = /^[1-9]\d*$/.test(rawPage) && Number.isSafeInteger(Number(rawPage)) ? Number(rawPage) : 1;
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getAccessToken();
        if (controller.signal.aborted) return;
        const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:5001" : undefined);
        if (!baseUrl) throw new Error();
        const base = new URL(baseUrl);
        if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error();
        const response = await fetch(new URL(`/api/batches/my-batches?page=${page}&limit=9`, base), { headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store", redirect: "error", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
        if (!response.ok) throw new Error(response.status === 401 ? "Your session expired. Log in again." : response.status === 403 ? "This list is available to operator accounts only." : "Unable to load your harvests. Please try again.");
        const parsed = resultSchema.safeParse(await response.json());
        if (!parsed.success) throw new Error("The harvest service returned an invalid response.");
        if (!controller.signal.aborted) setResult(parsed.data);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error && reason.message ? reason.message : "Unable to connect to the harvest service.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [page, retry]);

  const goToPage = useCallback((target: number) => {
    const params = new URLSearchParams(search.toString());
    params.set("page", String(target));
    router.push(`${pathname}?${params.toString()}`);
  }, [search, pathname, router]);

  if (loading) return <section className="space-y-5"><h1>My harvests</h1><Skeleton /></section>;
  if (error) return <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6"><h1>My harvests</h1><p role="alert" className="text-destructive">{error}</p><Button type="button" onClick={() => setRetry((n) => n + 1)} className="min-h-11">Retry</Button></section>;
  if (!result) return null;
  const { data, meta } = result;

  return (
    <section aria-labelledby="my-harvests-title" className="space-y-5">
      <div><h1 id="my-harvests-title">My harvests</h1><p className="mt-2 text-muted-foreground">All harvest batches associated with your operator account.</p></div>
      {data.length === 0 ? (
        <div className="rounded-2xl border bg-card p-6 text-card-foreground"><p role="status">You don’t have any harvest batches yet.</p></div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{meta.total.toLocaleString("en-BD")} batches · Page {meta.page} of {Math.max(meta.totalPages, 1)}</p>
          <div className="overflow-hidden rounded-2xl border bg-card text-card-foreground">
            <table className="w-full min-w-[850px] border-collapse text-left text-sm">
              <caption className="sr-only">Your harvest batches</caption>
              <thead className="bg-secondary text-secondary-foreground"><tr>{["Harvest", "Crop", "Harvest date", "Total / available", "Price per kg", "Status"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
              <tbody className="divide-y">
                {data.map((batch) => {
                  const parsedDate = new Date(batch.harvestDate);
                  const validDate = Number.isFinite(parsedDate.getTime());
                  return <tr key={`batch-${batch._id}`}>
                    <th scope="row" className="px-4 py-3 font-medium"><div className="flex min-w-56 items-center gap-3"><div className="w-20 overflow-hidden rounded-lg"><BatchImage src={batch.image} cropName={batch.cropName} sizes="80px" /></div><span className="max-w-64">{batch.title}</span></div></th>
                    <td className="px-4 py-3">{batch.cropName}</td>
                    <td className="whitespace-nowrap px-4 py-3">{validDate ? <time dateTime={parsedDate.toISOString()}>{date.format(parsedDate)}</time> : "Date unavailable"}</td>
                    <td className="whitespace-nowrap px-4 py-3">{number.format(batch.totalKg)} / {number.format(batch.availableKg)} kg</td>
                    <td className="whitespace-nowrap px-4 py-3">{money.format(batch.pricePerKg)}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-muted px-3 py-1 font-medium">{batch.status}</span></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" className="min-h-11" disabled={meta.page <= 1 || loading} onClick={() => goToPage(meta.page - 1)}>Previous</Button>
            <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Page {meta.page} of {Math.max(meta.totalPages, 1)}</span>
            <Button type="button" variant="outline" className="min-h-11" disabled={meta.page >= meta.totalPages || loading} onClick={() => goToPage(meta.page + 1)}>Next</Button>
          </div>
        </>
      )}
    </section>
  );
}
