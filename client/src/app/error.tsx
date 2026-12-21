"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleAlert, Leaf } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

// Root error boundary: replaces the page tree (including the public navbar and
// footer) when an unexpected error is thrown. Only a friendly message is shown;
// error details stay in the console so nothing sensitive reaches the user.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <section
        role="alert"
        aria-labelledby="error-title"
        className="w-full max-w-lg space-y-5 rounded-3xl border border-primary/10 bg-card p-6 text-center text-card-foreground shadow-sm sm:p-8"
      >
        <span
          aria-hidden="true"
          className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"
        >
          <CircleAlert className="size-6" strokeWidth={1.75} />
        </span>
        <p className="flex items-center justify-center gap-2 text-sm font-semibold text-primary">
          <Leaf aria-hidden="true" className="size-4" strokeWidth={1.75} />
          KrishiHaat
        </p>
        <h1 id="error-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Something went wrong
        </h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          We hit an unexpected problem while loading this page. Please try again,
          or head back to the home page and continue browsing.
        </p>
        <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Button type="button" className="min-h-12 rounded-full px-6" onClick={() => retry()}>
            Try again
          </Button>
          <Link
            href="/"
            className={buttonVariants({
              variant: "outline",
              className:
                "min-h-12 gap-2 rounded-full border-primary/30 bg-transparent px-6 text-primary hover:border-primary/60 hover:bg-secondary hover:text-primary motion-reduce:transition-none",
            })}
          >
            Back to Home
          </Link>
        </div>
      </section>
    </main>
  );
}
