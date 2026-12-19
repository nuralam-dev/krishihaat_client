"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, CircleX, Clock3, ShieldAlert, Sprout, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessTokenError, getAccessToken, useSession } from "@/lib/auth-client";
import { getPaymentResult, orderIdSchema, PaymentResultError, type PersistedPaymentResult } from "@/lib/payment-result";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" });
const quantity = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const MAX_RESULT_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 3000;
const presentation = {
  settled: { title: "Payment successful", description: "Your payment has been verified and recorded. Thank you for ordering with KrishiHaat.", icon: CircleCheck, style: "bg-primary/10 text-primary" },
  failed: { title: "Payment failed", description: "The saved payment result confirms this attempt failed. Your order remains available in My Orders.", icon: CircleX, style: "bg-destructive/10 text-destructive" },
  cancelled: { title: "Payment cancelled", description: "The saved payment result confirms this checkout was cancelled. You can review your order in My Orders.", icon: CircleX, style: "bg-muted text-muted-foreground" },
  pending: { title: "Payment is processing", description: "A final payment result is not available yet. Refresh the result to check for an update. Please avoid starting another payment while this is processing.", icon: Clock3, style: "bg-secondary text-primary" },
  refund_pending: { title: "Refund pending", description: "This payment is awaiting refund processing. A completed refund has not been confirmed. Check My Orders for updates.", icon: TriangleAlert, style: "bg-amber-50 text-amber-800" },
  manual_review: { title: "Payment requires review", description: "This payment needs manual review. Its final settlement or refund has not been confirmed. Please avoid starting another payment while it is under review.", icon: ShieldAlert, style: "bg-amber-50 text-amber-800" },
};
type State = { key: string; result: PersistedPaymentResult; checks: number; error?: never; status?: never } | { key: string; result?: never; checks?: never; error: string; status?: number };

export function PaymentResultSkeleton() {
  return <div role="status" className="space-y-5"><span className="sr-only">Verifying payment result…</span><div aria-hidden="true" className="mx-auto size-16 rounded-full bg-muted motion-safe:animate-pulse" /><div aria-hidden="true" className="mx-auto h-8 w-3/4 rounded-lg bg-muted motion-safe:animate-pulse" /><div aria-hidden="true" className="h-48 rounded-2xl bg-muted motion-safe:animate-pulse" /></div>;
}
function OrdersLink() {
  return <Link href="/dashboard/user/orders" className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90">My Orders</Link>;
}
export function PaymentResult() {
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending, isRefetching, error: sessionError, refetch } = useSession();
  const ids = search.getAll("orderId");
  const orderId = ids.length === 1 && orderIdSchema.safeParse(ids[0]).success ? ids[0].toLowerCase() : null;
  const userId = session?.user.id;
  const sessionId = session?.session.id;
  const role = session?.user.role;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const key = JSON.stringify([orderId, userId, sessionId, attempt]);
  const current = state?.key === key ? state : null;
  const safePath = ["/payment/success", "/payment/fail", "/payment/cancel", "/payment/pending"].includes(pathname) ? pathname : "/payment/pending";
  const returnTo = `${safePath}${orderId ? `?orderId=${encodeURIComponent(orderId)}` : ""}`;
  const loginHref = `/login?returnTo=${encodeURIComponent(returnTo)}`;

  useEffect(() => {
    if (orderId && !isPending && !isRefetching && !sessionError && !userId) router.replace(loginHref);
  }, [orderId, isPending, isRefetching, sessionError, userId, router, loginHref]);
  useEffect(() => {
    if (!orderId || !userId || role !== "user" || isPending || isRefetching || sessionError) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let checks = 0;
    async function load() {
      try {
        checks += 1;
        const token = await getAccessToken();
        const result = await getPaymentResult(orderId!, token, controller.signal);
        if (controller.signal.aborted) return;
        setState({ key, result, checks });
        // Only the API's pending outcome can schedule another read. Checkout is never retried.
        if (result.outcome === "pending" && checks < MAX_RESULT_ATTEMPTS) {
          timer = setTimeout(() => { void load(); }, POLL_INTERVAL_MS);
        }
      } catch (reason) {
        if (!controller.signal.aborted) setState({ key,
          error: reason instanceof PaymentResultError || reason instanceof AccessTokenError ? reason.message : "Unable to connect to verify your payment result. Your payment status has not been changed. Please retry.",
          status: reason instanceof PaymentResultError || reason instanceof AccessTokenError ? reason.status : undefined });
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [orderId, userId, sessionId, role, isPending, isRefetching, sessionError, key]);

  if (!orderId) return <div className="space-y-5 text-center"><h1 className="text-2xl font-semibold">Invalid order link</h1><p role="alert" className="text-muted-foreground">This link must include one valid 24-character order ID. Open your saved order from My Orders.</p><OrdersLink /></div>;
  if (isPending || isRefetching) return <PaymentResultSkeleton />;
  if (sessionError) return <div className="space-y-5 text-center"><h1 className="text-2xl font-semibold">Unable to check your account</h1><p role="alert" className="text-muted-foreground">Please retry your session check. You have not been signed out.</p><Button className="min-h-11" onClick={() => { void refetch().catch(() => {}); }}>Retry</Button></div>;
  if (!userId) return <div className="space-y-5 text-center"><p role="status">Please log in to view your payment result.</p><Link href={loginHref} className="inline-flex min-h-11 items-center text-primary underline">Log in</Link></div>;
  if (role !== "user") return <div className="space-y-5 text-center"><h1 className="text-2xl font-semibold">Buyer access required</h1><p role="alert" className="text-muted-foreground">Payment results are available only to the buyer who placed the order.</p><Link href="/dashboard" className="inline-flex min-h-11 items-center text-primary underline">Go to Dashboard</Link></div>;
  if (!current) return <PaymentResultSkeleton />;
  if (current.error) return <div className="space-y-5 text-center"><h1 className="text-2xl font-semibold">Unable to verify payment result</h1><p role="alert" className="text-muted-foreground">{current.error}</p><div className="flex flex-wrap justify-center gap-3"><Button className="min-h-11" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry verification</Button>{current.status === 401 && <Link href={loginHref} className="inline-flex min-h-11 items-center text-primary underline">Log in again</Link>}<OrdersLink /></div></div>;
  return <VerifiedResult result={current.result!} checks={current.checks!} onRefresh={() => setAttempt((value) => value + 1)} />;
}

function VerifiedResult({ result, checks, onRefresh }: { result: PersistedPaymentResult; checks: number; onRefresh: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const content = presentation[result.outcome];
  const Icon = content.icon;
  const safeImage = /^https?:\/\//i.test(result.image) || (result.image.startsWith("/") && !result.image.startsWith("//"));
  return <div className="space-y-6">
    <div className="space-y-3 text-center"><span className={`mx-auto flex size-18 items-center justify-center rounded-full ${content.style}`}><Icon aria-hidden="true" className="size-9" /></span><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Verified payment result</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{content.title}</h1><p role="status" className="mx-auto max-w-lg text-sm leading-relaxed text-muted-foreground">{content.description}</p></div>
    {result.outcome === "pending" && <p role="status" className="text-center text-sm text-muted-foreground">{checks < MAX_RESULT_ATTEMPTS ? "Checking automatically every 3 seconds, up to 10 checks." : "Automatic checks have stopped after 10 attempts. You can refresh manually or check My Orders for updates."}</p>}
    <div className="space-y-5 rounded-2xl border bg-background/60 p-4 sm:p-6">
      <div className="flex items-center gap-4"><div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-primary">{safeImage && !imageFailed ? (
        // Persisted product thumbnails can use arbitrary image hosts.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={result.image} width={64} height={64} alt="" className="size-full object-cover" onError={() => setImageFailed(true)} />
      ) : <Sprout aria-hidden="true" className="size-7" />}</div><div className="min-w-0"><h2 className="break-words font-semibold">{result.batchTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{result.cropName} · {quantity.format(result.quantityKg)} kg</p></div></div>
      <dl className="grid gap-4 border-t pt-5 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Order amount (BDT)</dt><dd className="mt-1 text-xl font-semibold text-primary">{money.format(result.totalAmount)}</dd></div>
        <div><dt className="text-muted-foreground">Transaction ID</dt><dd className="mt-1 break-all font-mono text-xs">{result.tranId || "Not available yet"}</dd></div>
        <div><dt className="text-muted-foreground">Payment provider</dt><dd className="mt-1">{result.provider === "stripe" ? "Stripe" : result.provider === "sslcommerz" ? "SSLCOMMERZ" : "Not available yet"}</dd></div>
        <div className="sm:col-span-2"><dt className="text-muted-foreground">Order ID</dt><dd className="mt-1 break-all font-mono text-xs">{result.orderId}</dd></div>
        <div><dt className="text-muted-foreground">Order status</dt><dd className="mt-1 capitalize">{result.orderStatus.replaceAll("_", " ")}</dd></div>
        <div><dt className="text-muted-foreground">Payment status</dt><dd className="mt-1 capitalize">{result.paymentStatus.replaceAll("_", " ")}</dd></div>
        <div><dt className="text-muted-foreground">Created</dt><dd className="mt-1"><time dateTime={result.createdAt}>{date.format(new Date(result.createdAt))}</time></dd></div>
      </dl>
    </div>
    <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center"><OrdersLink /><Link href={`/harvest-batches/${encodeURIComponent(result.batchId)}`} className="inline-flex min-h-11 items-center justify-center rounded-full border px-6 text-sm font-medium text-primary hover:bg-secondary">View Harvest</Link><Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onRefresh}>Refresh result</Button></div>
  </div>;
}
