"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/** The official four-colour Google "G" mark. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}

type GoogleSignInButtonProps = {
  /**
   * Sanitized internal path (the `destination` from `internalReturnPath`)
   * the user should land on after Google consent. When it is the root path
   * (no `returnTo` was supplied), the user is sent to their dashboard.
   */
  returnPath: string;
  /** Disables the button while the surrounding form is submitting. */
  disabled?: boolean;
};

export function GoogleSignInButton({ returnPath, disabled = false }: GoogleSignInButtonProps) {
  const [redirecting, setRedirecting] = useState(false);
  const redirectingRef = useRef(false);

  async function handleGoogleSignIn() {
    if (redirectingRef.current || disabled) return;
    redirectingRef.current = true;
    setRedirecting(true);

    // A user who arrived from a protected route (or a batch page) goes back
    // there after consent; everyone else lands on their dashboard, which
    // routes to the overview for their role.
    const destination = returnPath === "/" ? "/dashboard" : returnPath;
    // BetterAuth sends the browser to `${origin}/api/auth/callback/google`
    // after Google consent and then redirects here, so the callback must be
    // absolute and its origin must be listed in the server's trustedOrigins.
    const callbackURL = `${window.location.origin}${destination}`;
    let started = false;

    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        errorCallbackURL: callbackURL,
      });
      if (result.error) {
        toast.error(result.error.status === 429
          ? "Too many attempts. Please wait a moment and try Google again."
          : "Google sign-in is unavailable right now. Please try again.");
      } else if (result.data?.url) {
        // BetterAuth navigates to the Google consent page on success; the
        // button stays disabled because the page is about to unload.
        started = true;
      } else {
        toast.error("Google sign-in could not start. Please try again.");
      }
    } catch {
      toast.error("Could not reach the sign-in service. Please check your connection and try again.");
    } finally {
      if (!started) {
        redirectingRef.current = false;
        setRedirecting(false);
      }
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={redirecting || disabled}
      onClick={handleGoogleSignIn}
      className="min-h-11 w-full rounded-full"
    >
      {redirecting
        ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
        : <GoogleMark />}
      <span role="status">{redirecting ? "Redirecting to Google…" : "Continue with Google"}</span>
    </Button>
  );
}
