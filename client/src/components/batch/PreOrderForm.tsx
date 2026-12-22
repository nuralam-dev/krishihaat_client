"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { CheckoutFeedback, usePaymentCheckout } from "@/components/payment/PaymentCheckout";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { getAccessToken, useSession } from "@/lib/auth-client";
import { harvestApiUrl } from "@/lib/harvest-api";
import { getBatchAvailability } from "@/lib/batch-availability";
import type { BatchDetails } from "@/types/batch";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const controlClassName = "form-control mt-2";
type Field = "quantity" | "phone" | "address" | "district" | "postcode";

const orderResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    _id: z.string().min(1),
    totalAmount: z.number().positive(),
    status: z.literal("pending"),
    paymentStatus: z.literal("unpaid"),
  }),
});
type CreatedOrder = z.infer<typeof orderResponseSchema>["data"];

export function PreOrderForm({ batch, referenceTime }: { batch: BatchDetails; referenceTime: number }) {
  const id = useId();
  const checkout = usePaymentCheckout();
  const router = useRouter();
  const { data: session, isPending: sessionPending, error: sessionError, refetch } = useSession();
  const submissionLock = useRef(false);
  const confirmationRef = useRef<HTMLElement>(null);
  const [pending, setPending] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const [order, setOrder] = useState<CreatedOrder | null>(null);
  const minimum = Math.ceil(batch.minOrderKg);
  const maximum = Math.floor(batch.availableKg);
  const [quantity, setQuantity] = useState(String(minimum));
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [postcode, setPostcode] = useState("");
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [now, setNow] = useState(referenceTime);

  useEffect(() => {
    if (order) confirmationRef.current?.focus();
  }, [order]);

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
    postcode: /^[0-9]{4}$/.test(postcode.trim()) ? "" : "Enter exactly four digits (0–9) for the delivery postcode.",
  };
  const subtotal = quantityValid ? Math.round(amount * batch.pricePerKg * 100) / 100 : null;
  const total = subtotal === null ? null : Math.round((subtotal + batch.deliveryCharge) * 100) / 100;
  const returnPath = `/harvest-batches/${encodeURIComponent(batch._id)}`;
  const loginHref = `/login?returnTo=${encodeURIComponent(returnPath)}`;
  const buyer = session?.user.role === "user";
  const roleBlocked = Boolean(session?.user && !buyer);
  const blocked = unavailable || roleBlocked || sessionPending || Boolean(sessionError) || needsLogin || needsRefresh || outcomeUnknown || pending;
  const markTouched = (field: Field) => setTouched((previous) => ({ ...previous, [field]: true }));
  const showError = (field: Field) => !unavailable && Boolean(touched[field] && errors[field]);
  const errorMessage = (field: Field) => showError(field)
    ? <p id={`${id}-${field}-error`} className="mt-2 text-sm text-destructive">{errors[field]}</p>
    : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionLock.current || order || pending || outcomeUnknown) return;
    if (sessionPending) return;
    if (needsLogin || (!session?.user && !sessionError)) {
      router.push(loginHref);
      return;
    }
    if (blocked || !buyer) return;

    setSubmitError("");
    setTouched({ quantity: true, phone: true, address: true, district: true, postcode: true });
    const invalid = (Object.keys(errors) as Field[]).find((field) => errors[field]);
    if (invalid) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${invalid}"]`)?.focus();
      return;
    }
    if (getBatchAvailability(batch, Date.now()) !== "available" || amount < minimum || amount > Math.floor(batch.availableKg)) {
      setSubmitError("This harvest is no longer available for that quantity. Reload the batch to check its current stock.");
      setNeedsRefresh(true);
      return;
    }

    submissionLock.current = true;
    setPending(true);
    let postStarted = false;
    try {
      const orderApiUrl = harvestApiUrl("/api/orders");
      let token: string;
      try {
        token = await getAccessToken();
      } catch {
        setNeedsLogin(true);
        setSubmitError("Unable to verify your session. Log in again before placing an order.");
        return;
      }
      // Token retrieval may take time; check expiry again immediately before POST.
      if (getBatchAvailability(batch, Date.now()) !== "available") {
        setNeedsRefresh(true);
        setSubmitError("This harvest has closed or expired. Reload the batch for current availability.");
        return;
      }

      postStarted = true;
      const response = await fetch(orderApiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          batchId: batch._id,
          quantityKg: amount,
          buyerPhone: phone.trim(),
          deliveryAddress: address.trim(),
          deliveryDistrict: district,
          deliveryPostcode: postcode.trim(),
        }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        switch (response.status) {
          case 400:
            setSubmitError("The order was rejected. Check the quantity and delivery details, then reload the batch if needed.");
            break;
          case 401:
            setNeedsLogin(true);
            setSubmitError("Your session has expired. Log in again to place your order.");
            break;
          case 403:
            setSubmitError("Ordering is permitted for buyer accounts only. Your account is not allowed to place this order.");
            break;
          case 404:
          case 409:
            setNeedsRefresh(true);
            setSubmitError("This harvest or its stock has changed. Reload the batch before trying again.");
            break;
          case 429:
            setSubmitError("Too many requests. Please wait before trying again.");
            break;
          default:
            setOutcomeUnknown(true);
            setSubmitError("The service could not confirm the outcome. Check your orders before trying again to avoid a duplicate order.");
        }
        return;
      }
      const body: unknown = await response.json();
      const result = orderResponseSchema.safeParse(body);
      if (!result.success) {
        setOutcomeUnknown(true);
        setSubmitError("The service accepted the request, but the confirmation could not be read. Check your orders before trying again.");
        return;
      }
      setOrder(result.data.data);
      await checkout.start(result.data.data._id);
    } catch {
      if (postStarted) {
        setOutcomeUnknown(true);
        setSubmitError("The connection failed before the order could be confirmed. It may have been created. Check your orders before trying again.");
      } else {
        setSubmitError("Unable to connect to the order service. No order request was sent. Please try again later.");
      }
    } finally {
      setPending(false);
      submissionLock.current = false;
    }
  }

  if (order) {
    return (
      <section ref={confirmationRef} tabIndex={-1} aria-labelledby={`${id}-confirmation`} className="space-y-5 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6">
        <h2 id={`${id}-confirmation`} className="text-xl font-semibold tracking-tight text-primary">Pre-order created</h2>
        <dl className="space-y-3 text-sm">
          <div><dt className="text-muted-foreground">Order ID</dt><dd className="break-all font-medium">{order._id}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt>Total (BDT)</dt><dd className="font-semibold">{money.format(order.totalAmount)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Order status</dt><dd className="capitalize">{order.status}</dd></div>
          <div className="flex justify-between gap-2"><dt>Payment status</dt><dd className="capitalize">{order.paymentStatus}</dd></div>
        </dl>
        <p className="text-sm text-muted-foreground">Your pre-order is saved. Payment will be verified by the server after checkout.</p>
        <CheckoutFeedback state={checkout.state} />
        {/* Checkout init can fail after the order is stored: keep a direct way
            back into payment so the saved order is never left unpaid-only. */}
        {!checkout.busy && (
          <button type="button" onClick={() => { void checkout.start(order._id); }} className="min-h-11 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary">
            Pay with Stripe
          </button>
        )}
        <Link href="/dashboard/user/orders" prefetch={false} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">My Orders</Link>
      </section>
    );
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={handleSubmit}
      aria-busy={pending || sessionPending}
      aria-labelledby={`${id}-heading`}
      aria-describedby={`${id}-notice`}
      className="min-w-0 space-y-5 rounded-2xl border bg-card p-5 text-card-foreground sm:p-6"
    >
      <h2 id={`${id}-heading`} className="text-xl font-semibold tracking-tight text-primary">Pre-order this harvest</h2>
      <p id={`${id}-notice`} className="text-sm text-muted-foreground">Review your quantity and delivery details. The server confirms the final total when your pre-order is created, then opens Stripe checkout.</p>
      {unavailable && <p role="status" className="rounded-lg bg-muted p-3 text-sm">{unavailableMessage}</p>}
      {roleBlocked && <p role="status" className="rounded-lg bg-muted p-3 text-sm">Only buyer accounts can place pre-orders. Ordering is unavailable for operator and admin accounts.</p>}
      {sessionPending && <p role="status" className="text-sm text-muted-foreground">Checking your account…</p>}
      {sessionError && <div className="space-y-2"><p role="status" className="text-sm text-muted-foreground">Unable to check your account. Retry before ordering.</p><button type="button" onClick={() => { void refetch().catch(() => {}); }} className="min-h-11 text-primary underline">Retry account check</button></div>}
      <fieldset disabled={unavailable || roleBlocked || pending || outcomeUnknown || needsRefresh} className="min-w-0 space-y-5">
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
        <div>
          <label htmlFor={`${id}-postcode`} className="text-sm font-medium">Delivery Postcode</label>
          <input
            id={`${id}-postcode`} name="postcode" type="text" inputMode="numeric"
            autoComplete="postal-code" required maxLength={4} value={postcode}
            onChange={(event) => setPostcode(event.target.value)} onBlur={() => markTouched("postcode")}
            aria-invalid={showError("postcode")} aria-describedby={showError("postcode") ? `${id}-postcode-error` : undefined}
            className={controlClassName}
          />
          {errorMessage("postcode")}
        </div>
      </fieldset>
      <div aria-live="polite" aria-atomic="true" className="rounded-xl border border-primary/10 bg-secondary/50 p-4">
        <dl className="space-y-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><dt>Subtotal</dt><dd>{subtotal === null ? "—" : money.format(subtotal)}</dd></div>
          <div className="flex flex-wrap justify-between gap-2"><dt>Delivery charge</dt><dd>{money.format(batch.deliveryCharge)}</dd></div>
          <div className="flex flex-wrap justify-between gap-2 border-t pt-3 font-semibold"><dt>Estimated total (BDT)</dt><dd>{total === null ? "—" : money.format(total)}</dd></div>
        </dl>
      </div>
      {submitError && <p role="alert" className="rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-sm text-destructive">{submitError}</p>}
      {needsRefresh && <a href={returnPath} className="inline-flex min-h-11 items-center text-primary underline">Reload batch availability</a>}
      {outcomeUnknown && <Link href="/dashboard/user/orders" prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">Check your orders in Dashboard</Link>}
      <button type="submit" disabled={blocked || !buyer} className="min-h-11 w-full rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">{pending ? "Placing pre-order…" : "Pre-order & Pay with Stripe"}</button>
      {!sessionPending && !sessionError && (!session?.user || needsLogin) && (
        <Link href={loginHref} prefetch={false} className="flex min-h-11 items-center justify-center rounded-full border border-primary/25 px-4 text-center text-sm font-medium text-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Log in to pre-order
        </Link>
      )}
    </form>
  );
}
