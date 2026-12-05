
"use client";

/* ==========================================
   ELORA — REGISTRATION PAGE
   File #29
   ========================================== */

import { useState, type FormEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";


/* ==========================================
   1. REGISTRATION PAGE
   ========================================== */

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<
    "email" | "google" | null
  >(null);


  /* ========================================
     2. APPLICATION URL
     ======================================== */

  function getAppUrl() {
    return (
      process.env.NEXT_PUBLIC_APP_URL ||
      window.location.origin
    );
  }


  /* ========================================
     3. EMAIL REGISTRATION
     ======================================== */

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);

    const cleanEmail = email.trim().toLowerCase();

    if (
      !cleanEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError(
        "Your password must contain at least 8 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading("email");

    try {
      const supabase = createClient();
      const appUrl = getAppUrl();

      const { data, error: signUpError } =
        await supabase.auth.signUp({
          email: cleanEmail,
          password,

          options: {
            emailRedirectTo:
              `${appUrl}/auth/callback?next=/onboarding`,
          },
        });

      if (signUpError) {
        throw signUpError;
      }

      /*
        If email confirmation is disabled,
        Supabase may immediately return a session.

        Otherwise, the user must verify their email.
      */

      if (data.session) {
        router.replace("/onboarding");
        router.refresh();
        return;
      }

      router.push(
        `/verify?email=${encodeURIComponent(cleanEmail)}`,
      );
    } catch {
      setError(
        "We couldn't create your account. Please check your details and try again.",
      );
    } finally {
      setLoading(null);
    }
  }


  /* ========================================
     4. GOOGLE REGISTRATION
     ======================================== */

  async function handleGoogleSignIn() {
    setError(null);
    setLoading("google");

    try {
      const supabase = createClient();
      const appUrl = getAppUrl();

      const { error: googleError } =
        await supabase.auth.signInWithOAuth({
          provider: "google",

          options: {
            redirectTo:
              `${appUrl}/auth/callback?next=/onboarding`,
          },
        });

      if (googleError) {
        throw googleError;
      }
    } catch {
      setError(
        "We couldn't connect to Google. Please try again.",
      );

      setLoading(null);
    }
  }


  /* ========================================
     5. RENDER REGISTRATION PAGE
     ======================================== */

  return (
    <div className="space-y-7">

      {/* Heading */}

      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight">
          Create your account
        </h1>

        <p className="text-sm text-muted-foreground">
          Join Elora and start connecting.
        </p>
      </div>


      {/* Error message */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0"
          />

          <p>{error}</p>
        </div>
      )}


      {/* Google sign-in */}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading !== null}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface px-5 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading === "google" ? (
          <LoaderCircle
            size={19}
            className="animate-spin"
          />
        ) : (
          <svg
            viewBox="0 0 48 48"
            width="19"
            height="19"
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
              transform="translate(0 4)"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.62 5.91c4.45-4.1 7.14-10.13 7.14-17.56Z"
              transform="translate(0 0)"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z"
              transform="translate(0 0)"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.91-5.89l-7.62-5.91c-2.12 1.43-4.83 2.28-8.29 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
              transform="translate(0 0)"
            />
          </svg>
        )}

        Continue with Google
      </button>


      {/* Divider */}

      <div className="relative flex items-center">
        <div className="flex-1 border-t border-border" />

        <span className="px-4 text-xs font-medium text-muted-foreground">
          OR CONTINUE WITH EMAIL
        </span>

        <div className="flex-1 border-t border-border" />
      </div>


      {/* Email registration form */}

      <form
        onSubmit={handleSubmit}
        className="space-y-4"
      >

        {/* Email */}

        <div className="space-y-2">
          <label
            htmlFor="email"
            className="text-sm font-medium"
          >
            Email address
          </label>

          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            placeholder="you@example.com"
            disabled={loading !== null}
            className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          />
        </div>


        {/* Password */}

        <div className="space-y-2">
          <label
            htmlFor="password"
            className="text-sm font-medium"
          >
            Password
          </label>

          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            placeholder="At least 8 characters"
            disabled={loading !== null}
            className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          />
        </div>


        {/* Confirm password */}

        <div className="space-y-2">
          <label
            htmlFor="confirmPassword"
            className="text-sm font-medium"
          >
            Confirm password
          </label>

          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            placeholder="Enter your password again"
            disabled={loading !== null}
            className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          />
        </div>


        {/* Submit */}

        <button
          type="submit"
          disabled={loading !== null}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading === "email" ? (
            <>
              <LoaderCircle
                size={18}
                className="animate-spin"
              />

              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight size={17} />
            </>
          )}
        </button>

      </form>


      {/* Login link */}

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}

        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Log in
        </Link>
      </p>

    </div>
  );
}
