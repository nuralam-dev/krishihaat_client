import Link from "next/link";
import { notFound } from "next/navigation";
import { BatchImage } from "@/components/batch/BatchCard";
import { PreOrderForm } from "@/components/batch/PreOrderForm";
import { getBatch } from "@/lib/batches";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const date = new Intl.DateTimeFormat("en-BD", { dateStyle: "long", timeZone: "Asia/Dhaka" });

export default async function BatchDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) notFound();

  let batch;
  try {
    batch = await getBatch(id);
  } catch {
    return (
      <section className="space-y-4 py-8">
        <h1>Unable to load this harvest</h1>
        <p role="alert" className="text-muted-foreground">The harvest service is unavailable. Please try again.</p>
        <a href={`/harvest-batches/${encodeURIComponent(id)}`} className="text-primary underline">Try again</a>
        <p><Link href="/harvest-batches" className="text-primary underline">Back to harvest batches</Link></p>
      </section>
    );
  }
  if (!batch) notFound();

  const facts = [
    ["Crop", batch.cropName],
    ["Category", batch.category],
    ["Farm", batch.farmName],
    ...(batch.farmerName ? [["Farmer", batch.farmerName]] : []),
    ["District", batch.district],
    ["Price per kg", money.format(batch.pricePerKg)],
    ["Available stock", `${batch.availableKg} kg`],
    ["Minimum order", `${batch.minOrderKg} kg`],
    ["Delivery charge", money.format(batch.deliveryCharge)],
  ];

  return (
    <section className="min-w-0 space-y-5 py-3 sm:py-6" aria-labelledby="batch-title">
      <Link href="/harvest-batches" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">Back to harvest batches</Link>
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <article className="min-w-0 overflow-hidden rounded-3xl border border-primary/10 bg-card text-card-foreground">
          <BatchImage src={batch.image} cropName={batch.cropName} sizes="(min-width: 1024px) 60vw, 100vw" />
          <div className="space-y-6 p-5 sm:p-6">
            <h1 id="batch-title" className="break-words text-2xl font-semibold text-primary sm:text-3xl">{batch.title}</h1>
            <p className="whitespace-pre-wrap break-words text-muted-foreground">{batch.description || "No description provided."}</p>
            <dl className="grid gap-4 rounded-2xl border border-primary/10 bg-background/70 p-4 sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="break-words font-medium">{value}</dd>
                </div>
              ))}
              <div>
                <dt className="text-sm text-muted-foreground">Harvest date</dt>
                <dd className="font-medium"><time dateTime={batch.harvestDate}>{date.format(new Date(batch.harvestDate))}</time></dd>
              </div>
            </dl>
          </div>
        </article>
        {/* Availability uses the current server-render time, never a cached client timestamp. */}
        {/* eslint-disable-next-line react-hooks/purity */}
        <PreOrderForm key={batch._id} batch={batch} referenceTime={Date.now()} />
      </div>
    </section>
  );
}
