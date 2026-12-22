"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { getAccessToken } from "@/lib/auth-client";
import { initiatePayment, PaymentInitiationError } from "@/lib/payment-api";

type CheckoutState = { orderId: string; phase: "loading" | "redirecting" | "error"; message: string; uncertain?: boolean };
export function usePaymentCheckout() {
  const lock = useRef(false);
  const [state, setState] = useState<CheckoutState | null>(null);
  const busy = state?.phase === "loading" || state?.phase === "redirecting";
  async function start(orderId: string) {
    if (lock.current) return;
    lock.current = true;
    setState({ orderId, phase: "loading", message: "Preparing secure Stripe checkout…" });
    try {
      const checkoutUrl = await initiatePayment(orderId, getAccessToken);
      setState({ orderId, phase: "redirecting", message: "Opening secure Stripe checkout…" });
      window.location.assign(checkoutUrl);
    } catch (reason) {
      const message = reason instanceof PaymentInitiationError ? reason.message : "Checkout could not open. Review your saved order in My Orders before continuing.";
      setState({ orderId, phase: "error", uncertain: !(reason instanceof PaymentInitiationError) || reason.uncertain, message });
      // The inline feedback below stays for the page, the toast covers the
      // moment the buyer is looking at the order list instead.
      toast.error(message);
      // A finished attempt never keeps the order locked: the retry endpoint
      // decides whether a checkout is still active.
      lock.current = false;
    }
  }
  return { state, busy, start };
}

export function CheckoutFeedback({ state }: { state: CheckoutState | null }) {
  if (!state) return null;
  return <div aria-busy={state.phase !== "error"} className={`space-y-2 rounded-xl border p-4 text-sm ${state.phase === "error" ? "border-destructive/15 bg-destructive/5" : "border-primary/10 bg-secondary/50"}`}>
    <p role={state.phase === "error" ? "alert" : "status"}>{state.message}</p>
    {state.phase === "error" && <>
      <p className="break-all text-xs text-muted-foreground">Saved order: {state.orderId}</p>
      {state.uncertain && <p className="text-xs text-muted-foreground">Your order is saved and unchanged — pressing Pay with Stripe again is safe.</p>}
      <Link href="/dashboard/user/orders" prefetch={false} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">View My Orders</Link>
    </>}
  </div>;
}
