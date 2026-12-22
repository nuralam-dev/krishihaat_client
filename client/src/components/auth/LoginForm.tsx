"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { authLinks } from "@/components/shared/navigation";
import { signIn } from "@/lib/auth-client";
import { GoogleSignInButton } from "./GoogleSignInButton";

const controlClassName = "form-control mt-2";

function internalReturnPath(value?: string): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(decoded)) return "/";
    const base = "https://krishihaat.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || decodeURIComponent(url.pathname).startsWith("//")) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function LoginForm({ returnTo }: { returnTo?: string }) {
  const id = useId();
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const destination = internalReturnPath(returnTo);
  const emailError = z.email().max(254).safeParse(email.trim()).success ? "" : "Enter a valid email address.";
  const passwordError = password.length > 0 ? "" : "Enter your password.";
  const registerLink = authLinks.find((link) => link.href === "/register")!;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setTouched({ email: true, password: true });
    if (emailError || passwordError) {
      (emailError ? emailRef : passwordRef).current?.focus();
      return;
    }

    submitting.current = true;
    setPending(true);
    let succeeded = false;
    try {
      const result = await signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.status === 429
          ? "Too many login attempts. Please wait and try again."
          : result.error.code === "INVALID_EMAIL_OR_PASSWORD" || result.error.status === 401
            ? "Unable to log in. Check your email and password."
            : "Unable to log in right now. Please try again later.");
        return;
      }
      if (!result.data) {
        setError("Unable to log in right now. Please try again later.");
        return;
      }
      succeeded = true;
      setPassword("");
      router.replace(destination);
      router.refresh();
    } catch {
      setError("Unable to connect to the login service. Please try again.");
    } finally {
      if (!succeeded) {
        submitting.current = false;
        setPending(false);
      }
    }
  }

  return (
    <form method="post" noValidate onSubmit={handleSubmit} aria-label="Email and password login" aria-busy={pending} className="space-y-5">
      <GoogleSignInButton returnPath={destination} disabled={pending} />
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
        <span>or</span>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="text-sm font-medium">Email address</label>
        <input
          ref={emailRef} id={`${id}-email`} name="email" type="email" autoComplete="email"
          autoCapitalize="none" spellCheck={false} required maxLength={254} readOnly={pending} value={email}
          onChange={(event) => { setEmail(event.target.value); setError(""); }}
          onBlur={() => setTouched((previous) => ({ ...previous, email: true }))}
          aria-invalid={touched.email && Boolean(emailError)}
          aria-describedby={touched.email && emailError ? `${id}-email-error` : undefined}
          className={controlClassName}
        />
        {touched.email && emailError && <p id={`${id}-email-error`} className="mt-2 text-sm text-destructive">{emailError}</p>}
      </div>
      <div>
        <label htmlFor={`${id}-password`} className="text-sm font-medium">Password</label>
        <div className="relative">
          <input
            ref={passwordRef} id={`${id}-password`} name="password" type={showPassword ? "text" : "password"}
            autoComplete="current-password" required readOnly={pending} value={password}
            onChange={(event) => { setPassword(event.target.value); setError(""); }}
            onBlur={() => setTouched((previous) => ({ ...previous, password: true }))}
            aria-invalid={touched.password && Boolean(passwordError)}
            aria-describedby={touched.password && passwordError ? `${id}-password-error` : undefined}
            className={`${controlClassName} pr-14`}
          />
          <Button
            type="button" variant="ghost" size="icon" disabled={pending}
            onClick={() => setShowPassword((previous) => !previous)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword} aria-controls={`${id}-password`}
            className="absolute right-0 top-2 min-h-11 min-w-11"
          >
            {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </Button>
        </div>
        {touched.password && passwordError && <p id={`${id}-password-error`} className="mt-2 text-sm text-destructive">{passwordError}</p>}
      </div>
      {error && <p role="alert" className="rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending} className="min-h-11 w-full rounded-full">
        {pending && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
        <span role="status">{pending ? "Logging in…" : "Log in"}</span>
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Don’t have an account?{" "}
        <Link href={destination === "/" ? registerLink.href : `${registerLink.href}?returnTo=${encodeURIComponent(destination)}`} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
          Register
        </Link>
      </p>
    </form>
  );
}
