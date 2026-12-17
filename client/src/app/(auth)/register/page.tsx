import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Register" };

type RegisterSearchParams = Promise<Record<string, string | string[] | undefined>>;

async function RegisterContent({ searchParams }: { searchParams: RegisterSearchParams }) {
  const { role, returnTo } = await searchParams;
  return (
    <RegisterForm
      key={role === "operator" ? "operator" : "user"}
      initialRole={role === "operator" ? "operator" : "user"}
      returnTo={typeof returnTo === "string" ? returnTo : undefined}
    />
  );
}

export default function RegisterPage({ searchParams }: { searchParams: RegisterSearchParams }) {
  return (
    <main id="main-content" className="container flex flex-1 items-center justify-center py-8 sm:py-12">
      <section aria-labelledby="register-title" className="w-full max-w-md space-y-6 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-primary">KrishiHaat</Link>
        <div className="space-y-2">
          <h1 id="register-title">Create your account</h1>
          <p className="text-muted-foreground">Join as a buyer or farm operator.</p>
        </div>
        <Suspense fallback={<p role="status" className="py-12 text-center text-muted-foreground">Loading registration form…</p>}>
          <RegisterContent searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
