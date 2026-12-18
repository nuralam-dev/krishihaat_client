import { z } from "zod";
import { harvestApiUrl } from "./harvest-api";

export class PaymentInitiationError extends Error {
  constructor(message: string, public readonly uncertain = false) {
    super(message);
    this.name = "PaymentInitiationError";
  }
}

export function validateSandboxGateway(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "sandbox.sslcommerz.com" || url.port || url.username || url.password || url.hash) {
    throw new Error("Invalid SSLCommerz sandbox gateway URL.");
  }
  return url.href;
}

const responseSchema = z.object({
  success: z.literal(true),
  data: z.object({ orderId: z.string().min(1), tranId: z.string().min(1), gatewayUrl: z.string().min(1) }),
});

// Keep locks across component remounts and the desktop/mobile renderings.
// An uncertain outcome must never cause another automatic initiation.
const attempts = new Set<string>();
export async function initiatePayment(orderId: string, getToken: () => Promise<string>): Promise<string> {
  if (attempts.has(orderId)) throw new PaymentInitiationError("Checkout has already been requested for this order. Review My Orders before trying again.", true);
  attempts.add(orderId);
  let sent = false;
  try {
    const url = harvestApiUrl("/api/payments/init");
    let token: string;
    try { token = await getToken(); } catch {
      throw new PaymentInitiationError("Unable to verify your session for checkout. Your order is saved. Log in again or try from My Orders.");
    }
    sent = true;
    const response = await fetch(url, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
    const errors: Record<number, string> = {
      400: "Checkout was rejected. Review your saved order and delivery details in My Orders.",
      401: "Your access token was rejected. Log in again before starting checkout from My Orders.",
      403: "Checkout is available only to the buyer who owns this order.",
      404: "This order could not be found. Refresh My Orders before continuing.",
      409: "Checkout conflicts with the current order or payment state. Review My Orders before continuing.",
      503: "Checkout is currently unavailable. Your order is saved. Review My Orders before trying again later.",
    };
    if (response.status !== 201) {
      throw new PaymentInitiationError(errors[response.status] || "Checkout could not be confirmed. Your order is saved. Review My Orders before trying again.",
        response.status === 409 || response.status === 503 || !errors[response.status]);
    }
    const result = responseSchema.safeParse(await response.json());
    if (!result.success || result.data.data.orderId !== orderId) throw new Error("Invalid checkout response");
    return validateSandboxGateway(result.data.data.gatewayUrl);
  } catch (reason) {
    const error = reason instanceof PaymentInitiationError ? reason : new PaymentInitiationError(sent
      ? "Checkout could not be confirmed or its redirect could not be validated. Your order is saved. Review My Orders before trying again; this request will not retry automatically."
      : "Checkout could not start. Your order is saved. Please try from My Orders.", sent);
    if (!error.uncertain) attempts.delete(orderId);
    throw error;
  }
}
