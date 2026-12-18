import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Leaf } from "lucide-react";
import { PaymentResultSkeleton } from "@/components/payment/PaymentResult";

export const metadata: Metadata = { title: "Payment result", robots: { index: false, follow: false } };
export default function PaymentLayout({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh flex-col items-center bg-background px-4 py-8 sm:py-12">
    <Link href="/" className="mb-8 flex min-h-11 items-center gap-2 text-xl font-semibold text-primary"><Leaf aria-hidden="true" className="size-7" />KrishiHaat</Link>
    <section aria-label="Payment result" className="w-full max-w-2xl rounded-3xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8"><Suspense fallback={<PaymentResultSkeleton />}>{children}</Suspense></section>
  </main>;
}
