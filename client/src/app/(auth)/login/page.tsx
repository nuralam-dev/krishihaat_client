import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Leaf } from "lucide-react";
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
    <main id="main-content" className="container flex min-w-0 flex-1 items-center justify-center py-8 sm:py-10">
      <section aria-labelledby="login-title" className="w-full min-w-0 max-w-md space-y-6 rounded-3xl border border-primary/10 bg-card p-5 text-card-foreground sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-primary"><Leaf aria-hidden="true" className="size-5" />KrishiHaat</Link>
        <div className="space-y-2">
          <h1 id="login-title">Welcome back</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">Log in with your email and password.</p>
        </div>
        <Suspense fallback={<p role="status" className="py-6 text-center text-sm text-muted-foreground motion-safe:animate-pulse">Loading login form…</p>}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
