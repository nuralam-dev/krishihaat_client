"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getBatchAvailability } from "@/lib/batch-availability";
import type { BatchDetails } from "@/types/batch";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const controlClassName = "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";
type Field = "quantity" | "phone" | "address" | "district";

export function PreOrderForm({ batch, referenceTime }: { batch: BatchDetails; referenceTime: number }) {
  const id = useId();
  const minimum = Math.ceil(batch.minOrderKg);
  const maximum = Math.floor(batch.availableKg);
  const [quantity, setQuantity] = useState(String(minimum));
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [now, setNow] = useState(referenceTime);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const availability = getBatchAvailability(batch, now);
  const unavailable = availability !== "available" || maximum < minimum;
  const unavailableMessage = availability === "closed"
    ? "This batch is closed or its harvest date has passed. Pre-ordering is unavailable."
    : "There is insufficient stock for the minimum order. Pre-ordering is unavailable.";
  const amount = Number(quantity);
  const quantityValid = quantity.trim() !== "" && Number.isSafeInteger(amount) && amount >= minimum && amount <= maximum;
  const errors: Record<Field, string> = {
    quantity: quantityValid ? "" : `Enter a whole number from ${minimum} to ${maximum} kg.`,
    phone: /^(?:\+?880|0)1[3-9]\d{8}$/.test(phone.trim()) ? "" : "Enter a valid Bangladesh mobile number, such as 01712345678.",
    address: address.trim().length >= 10 && address.trim().length <= 500 ? "" : "Enter a delivery address between 10 and 500 characters.",
    district: BANGLADESH_DISTRICTS.some((value) => value === district) ? "" : "Choose a delivery district.",
  };
  const subtotal = quantityValid ? Math.round(amount * batch.pricePerKg * 100) / 100 : null;
  const total = subtotal === null ? null : Math.round((subtotal + batch.deliveryCharge) * 100) / 100;
  const returnPath = `/harvest-batches/${encodeURIComponent(batch._id)}`;
  const markTouched = (field: Field) => setTouched((previous) => ({ ...previous, [field]: true }));
  const showError = (field: Field) => !unavailable && Boolean(touched[field] && errors[field]);
  const errorMessage = (field: Field) => showError(field)
    ? <p id={`${id}-${field}-error`} className="mt-2 text-sm text-destructive">{errors[field]}</p>
    : null;

  return (
    <form
      method="post"
      onSubmit={(event) => event.preventDefault()}
      aria-labelledby={`${id}-heading`}
      aria-describedby={`${id}-notice`}
      className="min-w-0 space-y-5 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6"
    >
      <h2 id={`${id}-heading`} className="text-2xl font-semibold">Pre-order this harvest</h2>
      <p id={`${id}-notice`} className="text-sm text-muted-foreground">Estimate your order below. Order submission will be available after login integration is complete.</p>
      {unavailable && <p role="status" className="rounded-lg bg-muted p-3 text-sm">{unavailableMessage}</p>}
      <fieldset disabled={unavailable} className="min-w-0 space-y-5">
        <legend className="sr-only">Pre-order quantity and delivery details</legend>
        <div>
          <label htmlFor={`${id}-quantity`} className="text-sm font-medium">Quantity (kg)</label>
          <input
            id={`${id}-quantity`} name="quantity" type="number" inputMode="numeric"
            min={minimum} max={maximum} step={1} required value={quantity}
            onChange={(event) => setQuantity(event.target.value)} onBlur={() => markTouched("quantity")}
            aria-invalid={showError("quantity")}
            aria-describedby={`${id}-quantity-hint${showError("quantity") ? ` ${id}-quantity-error` : ""}`}
            className={controlClassName}
          />
          <p id={`${id}-quantity-hint`} className="mt-2 text-sm text-muted-foreground">Minimum {minimum} kg · Available {batch.availableKg} kg. Whole kilograms only.</p>
          {errorMessage("quantity")}
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className="text-sm font-medium">Phone number</label>
          <input
            id={`${id}-phone`} name="phone" type="tel" autoComplete="tel" required
            pattern="(?:\+?880|0)1[3-9][0-9]{8}" maxLength={14} placeholder="01712345678" value={phone}
            onChange={(event) => setPhone(event.target.value)} onBlur={() => markTouched("phone")}
            aria-invalid={showError("phone")} aria-describedby={showError("phone") ? `${id}-phone-error` : undefined}
            className={controlClassName}
          />
          {errorMessage("phone")}
        </div>
        <div>
          <label htmlFor={`${id}-address`} className="text-sm font-medium">Delivery address</label>
          <textarea
            id={`${id}-address`} name="address" autoComplete="street-address" required rows={3}
            minLength={10} maxLength={500} value={address}
            onChange={(event) => setAddress(event.target.value)} onBlur={() => markTouched("address")}
            aria-invalid={showError("address")} aria-describedby={showError("address") ? `${id}-address-error` : undefined}
            className={controlClassName}
          />
          {errorMessage("address")}
        </div>
        <div>
          <label htmlFor={`${id}-district`} className="text-sm font-medium">Delivery district</label>
          <select
            id={`${id}-district`} name="district" autoComplete="address-level2" required value={district}
            onChange={(event) => setDistrict(event.target.value)} onBlur={() => markTouched("district")}
            aria-invalid={showError("district")} aria-describedby={showError("district") ? `${id}-district-error` : undefined}
            className={controlClassName}
          >
            <option value="">Choose a district</option>
            {BANGLADESH_DISTRICTS.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          {errorMessage("district")}
        </div>
      </fieldset>
      <div aria-live="polite" aria-atomic="true" className="rounded-lg bg-secondary p-4">
        <dl className="space-y-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><dt>Subtotal</dt><dd>{subtotal === null ? "—" : money.format(subtotal)}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt>Delivery charge</dt><dd>{money.format(batch.deliveryCharge)}</dd></div>
          <div className="flex flex-wrap justify-between gap-2 border-t pt-3 font-semibold"><dt>Estimated total (BDT)</dt><dd>{total === null ? "—" : money.format(total)}</dd></div>
        </dl>
      </div>
      <button type="submit" disabled className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground opacity-60">Pre-order unavailable</button>
      <Link href={`/login?returnTo=${encodeURIComponent(returnPath)}`} prefetch={false} className="flex min-h-11 items-center justify-center rounded-lg border border-primary px-4 text-center text-sm font-medium text-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        Log in to prepare for pre-ordering
      </Link>
    </form>
  );
}
