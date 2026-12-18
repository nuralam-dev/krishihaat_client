"use client";

import { useRef, useState } from "react";
import Link from "next/link";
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
    setState({ orderId, phase: "loading", message: "Preparing secure SSLCommerz sandbox checkout…" });
    try {
      const gatewayUrl = await initiatePayment(orderId, getAccessToken);
      setState({ orderId, phase: "redirecting", message: "Opening secure SSLCommerz sandbox checkout…" });
      window.location.assign(gatewayUrl);
    } catch (reason) {
      setState({ orderId, phase: "error", uncertain: !(reason instanceof PaymentInitiationError) || reason.uncertain,
        message: reason instanceof PaymentInitiationError ? reason.message : "Checkout could not open. Review your saved order in My Orders before continuing." });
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
      <Link href="/dashboard/user/orders" prefetch={false} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">View My Orders</Link>
    </>}
  </div>;
}
