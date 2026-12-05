
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
} from "lucide-react";

import { resendSignupVerification } from "@/app/actions/auth";

function VerifyContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email")?.trim() ?? "";

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    if (!email || loading) return;

    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const result = await resendSignupVerification(email);

      if (!result.success) {
        setError(
          result.error ??
            "We couldn't resend the verification email. Please try again.",
        );
        return;
      }

      setMessage(
        "A new verification email has been sent. Please check your inbox.",
      );
    } catch {
      setError(
        "Something went wrong. Please try again later.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-7 text-center">
      {/* Icon */}

      <div className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-primary/10 text-primary">
        <MailCheck size={38} strokeWidth={1.7} />
      </div>

      {/* Heading */}

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          Check your inbox
        </h1>

        <p className="text-sm leading-relaxed text-muted-foreground">
          We've sent you an email with a verification
          link. Open it to confirm your email address
          and continue setting up your Elora account.
        </p>
      </div>

      {/* Email address */}

      {email && (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="mb-1 text-xs text-muted-foreground">
            Verification email sent to
          </p>

          <p className="break-all text-sm font-semibold">
            {email}
          </p>
        </div>
      )}

      {/* Instructions */}

      <div className="space-y-4 rounded-xl bg-surface-muted p-4 text-left">
        <div className="flex items-start gap-3">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-primary"
          />

          <div>
            <p className="text-sm font-medium">
              Verify your email
            </p>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Click the verification link in the email
              sent by Supabase. This confirms that you
              own the email address.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MailCheck
            size={18}
            className="mt-0.5 shrink-0 text-primary"
          />

          <div>
            <p className="text-sm font-medium">
              Check your spam folder
            </p>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              If the email doesn't appear in your inbox,
              check your spam or junk folder.
            </p>
          </div>
        </div>
      </div>

      {/* Resend feedback */}

      {message && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 text-left text-sm text-foreground"
        >
          <CheckCircle2
            size={18}
            className="mt-0.5 shrink-0 text-primary"
          />
          <p>{message}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-left text-sm text-destructive"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0"
          />
          <p>{error}</p>
        </div>
      )}

      {/* Resend verification */}

      {email && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Didn't receive the email?
          </p>

          <button
            type="button"
            onClick={handleResend}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
                Sending...
              </>
            ) : (
              "Resend verification email"
            )}
          </button>
        </div>
      )}

      {/* Continue to login */}

      <Link
        href="/login"
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Continue to login
        <ArrowRight size={17} />
      </Link>

      {/* Back to registration */}

      <div className="space-y-2">
        <Link
          href="/register"
          className="block text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to registration
        </Link>

        <Link
          href="/welcome"
          className="inline-flex text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to welcome
        </Link>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-12">
          <LoaderCircle
            size={24}
            className="animate-spin text-primary"
          />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
