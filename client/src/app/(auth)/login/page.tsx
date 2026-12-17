import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Login",
};

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>;

async function LoginContent({ searchParams }: { searchParams: LoginSearchParams }) {
  const { returnTo } = await searchParams;
  return <LoginForm returnTo={typeof returnTo === "string" ? returnTo : undefined} />;
}

export default function LoginPage({ searchParams }: { searchParams: LoginSearchParams }) {
  return (
    <main id="main-content" className="container flex flex-1 items-center justify-center py-8 sm:py-12">
      <section aria-labelledby="login-title" className="w-full max-w-md space-y-6 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-primary">KrishiHaat</Link>
        <div className="space-y-2">
          <h1 id="login-title">Welcome back</h1>
          <p className="text-muted-foreground">Log in with your email and password.</p>
        </div>
        <Suspense fallback={<p role="status" className="py-12 text-center text-muted-foreground">Loading login form…</p>}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
