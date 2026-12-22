"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { BANGLADESH_DISTRICTS } from "@/constants/batch-filters";
import { signUp } from "@/lib/auth-client";
import { GoogleSignInButton } from "./GoogleSignInButton";

const controlClassName = "form-control mt-2";
type Role = "user" | "operator";
type Values = { name: string; email: string; password: string; confirmPassword: string; phone: string; district: string; address: string; farmName: string };
type Field = keyof Values;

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

export function RegisterForm({ initialRole = "user", returnTo }: { initialRole?: Role; returnTo?: string }) {
  const id = useId();
  const router = useRouter();
  const submitting = useRef(false);
  const [role, setRole] = useState<Role>(initialRole === "operator" ? "operator" : "user");
  const [values, setValues] = useState<Values>({ name: "", email: "", password: "", confirmPassword: "", phone: "", district: "", address: "", farmName: "" });
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const destination = internalReturnPath(returnTo);
  const loginHref = destination === "/" ? "/login" : `/login?returnTo=${encodeURIComponent(destination)}`;
  const errors: Record<Field, string> = {
    name: values.name.trim().length > 0 && values.name.trim().length <= 100 ? "" : "Enter your name (up to 100 characters).",
    email: z.email().max(254).safeParse(values.email.trim()).success ? "" : "Enter a valid email address.",
    password: values.password.length >= 6 && values.password.length <= 128 && /[A-Z]/.test(values.password) && /[a-z]/.test(values.password) ? "" : "Use 6–128 characters with an uppercase and a lowercase letter.",
    confirmPassword: values.confirmPassword && values.confirmPassword === values.password ? "" : "Passwords must match.",
    phone: /^(?:\+?880|0)1[3-9]\d{8}$/.test(values.phone.trim()) ? "" : "Enter a valid Bangladesh mobile number, such as 01712345678.",
    district: BANGLADESH_DISTRICTS.some((district) => district === values.district) ? "" : "Choose a valid district.",
    address: values.address.trim().length > 0 && values.address.trim().length <= 500 ? "" : "Enter your address (up to 500 characters).",
    farmName: role === "operator" && (!values.farmName.trim() || values.farmName.trim().length > 120) ? "Enter your farm name (up to 120 characters)." : "",
  };
  const hasError = (field: Field) => Boolean(touched[field] && errors[field]);
  const describe = (field: Field) => [field === "password" ? `${id}-password-hint` : "", hasError(field) ? `${id}-${field}-error` : ""].filter(Boolean).join(" ") || undefined;
  const touch = (field: Field) => setTouched((previous) => ({ ...previous, [field]: true }));
  const update = (field: Field, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setError("");
  };
  const fieldError = (field: Field) => hasError(field) ? <p id={`${id}-${field}-error`} className="mt-2 text-sm text-destructive">{errors[field]}</p> : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    const fields = Object.keys(errors) as Field[];
    setTouched(Object.fromEntries(fields.map((field) => [field, true])));
    const invalid = fields.find((field) => errors[field]);
    if (invalid) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${invalid}"]`)?.focus();
      return;
    }

    submitting.current = true;
    setPending(true);
    let succeeded = false;
    try {
      const result = await signUp.email({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: role === "operator" ? "operator" : "user",
        phone: values.phone.trim(),
        district: values.district,
        address: values.address.trim(),
        ...(role === "operator" ? { farmName: values.farmName.trim() } : {}),
      });
      if (result.error) {
        setError(result.error.status === 429
          ? "Too many registration attempts. Please wait and try again."
          : result.error.status >= 500
            ? "Registration is unavailable right now. Please try again later."
            : "Unable to create your account. Check your details or try logging in if you already registered.");
        return;
      }
      if (!result.data) {
        setError("Unable to confirm registration. Try logging in before registering again.");
        return;
      }
      succeeded = true;
      setValues((previous) => ({ ...previous, password: "", confirmPassword: "" }));
      // BetterAuth returns a null token when registration does not create a session.
      router.replace(result.data.token ? destination : loginHref);
      router.refresh();
    } catch {
      setError("Unable to connect to the registration service. Please try again, or log in if your account was created.");
    } finally {
      if (!succeeded) {
        submitting.current = false;
        setPending(false);
      }
    }
  }

  function textField(field: "name" | "email" | "phone" | "farmName", label: string, type: string, autoComplete: string, maxLength: number) {
    return (
      <div>
        <label htmlFor={`${id}-${field}`} className="text-sm font-medium">{label}</label>
        <input
          id={`${id}-${field}`} name={field} type={type} autoComplete={autoComplete} required
          maxLength={maxLength} readOnly={pending} value={values[field]}
          autoCapitalize={field === "email" ? "none" : undefined} spellCheck={field === "email" ? false : undefined}
          onChange={(event) => update(field, event.target.value)} onBlur={() => touch(field)}
          aria-invalid={hasError(field)} aria-describedby={describe(field)} className={controlClassName}
        />
        {fieldError(field)}
      </div>
    );
  }

  return (
    <form method="post" noValidate onSubmit={handleSubmit} aria-label="Create an account" aria-busy={pending} className="space-y-5">
      <GoogleSignInButton returnPath={destination} disabled={pending} />
      {role === "operator" && (
        <p className="text-xs text-muted-foreground">Google sign-up creates a buyer account. Use the form below to register as an operator.</p>
      )}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
        <span>or</span>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>
      {textField("name", "Name", "text", "name", 100)}
      {textField("email", "Email address", "email", "email", 254)}
      {(["password", "confirmPassword"] as const).map((field) => (
        <div key={field}>
          <label htmlFor={`${id}-${field}`} className="text-sm font-medium">{field === "password" ? "Password" : "Confirm password"}</label>
          <div className="relative">
            <input
              id={`${id}-${field}`} name={field} type={visible[field] ? "text" : "password"}
              autoComplete="new-password" required minLength={6} maxLength={128} readOnly={pending} value={values[field]}
              onChange={(event) => update(field, event.target.value)} onBlur={() => touch(field)}
              aria-invalid={hasError(field)} aria-describedby={describe(field)} className={`${controlClassName} pr-14`}
            />
            <Button
              type="button" variant="ghost" size="icon" disabled={pending}
              onClick={() => setVisible((previous) => ({ ...previous, [field]: !previous[field] }))}
              aria-label={`${visible[field] ? "Hide" : "Show"} ${field === "password" ? "password" : "confirm password"}`}
              aria-pressed={visible[field]} aria-controls={`${id}-${field}`} className="absolute right-0 top-2 min-h-11 min-w-11"
            >
              {visible[field] ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          {field === "password" && <p id={`${id}-password-hint`} className="mt-2 text-sm text-muted-foreground">At least 6 characters, including an uppercase and a lowercase letter.</p>}
          {fieldError(field)}
        </div>
      ))}
      <div>
        <label htmlFor={`${id}-role`} className="text-sm font-medium">Account type</label>
        <select
          id={`${id}-role`} name="role" value={role} disabled={pending}
          onChange={(event) => { setRole(event.target.value === "operator" ? "operator" : "user"); setError(""); }}
          aria-describedby={role === "operator" ? `${id}-verification` : undefined} className={controlClassName}
        >
          <option value="user">Buyer</option>
          <option value="operator">Operator</option>
        </select>
      </div>
      {role === "operator" && (
        <>
          <p id={`${id}-verification`} role="status" className="rounded-xl border border-primary/10 bg-secondary/60 p-3 text-sm text-secondary-foreground">New operator accounts require admin verification. Creating an account does not grant verified operator status.</p>
          {textField("farmName", "Farm name", "text", "organization", 120)}
        </>
      )}
      {textField("phone", "Phone number", "tel", "tel", 14)}
      <div>
        <label htmlFor={`${id}-district`} className="text-sm font-medium">District</label>
        <select
          id={`${id}-district`} name="district" autoComplete="address-level2" required disabled={pending} value={values.district}
          onChange={(event) => update("district", event.target.value)} onBlur={() => touch("district")}
          aria-invalid={hasError("district")} aria-describedby={describe("district")} className={controlClassName}
        >
          <option value="">Choose a district</option>
          {BANGLADESH_DISTRICTS.map((district) => <option key={district} value={district}>{district}</option>)}
        </select>
        {fieldError("district")}
      </div>
      <div>
        <label htmlFor={`${id}-address`} className="text-sm font-medium">Address</label>
        <textarea
          id={`${id}-address`} name="address" autoComplete="street-address" required rows={3} maxLength={500} readOnly={pending} value={values.address}
          onChange={(event) => update("address", event.target.value)} onBlur={() => touch("address")}
          aria-invalid={hasError("address")} aria-describedby={describe("address")} className={controlClassName}
        />
        {fieldError("address")}
      </div>
      {error && <p role="alert" className="rounded-xl border border-destructive/15 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending} className="min-h-11 w-full rounded-full">
        {pending && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
        <span role="status">{pending ? "Creating account…" : "Create account"}</span>
      </Button>
      <p className="text-center text-sm text-muted-foreground">Already have an account?{" "}
        <Link href={loginHref} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Log in</Link>
      </p>
    </form>
  );
}
