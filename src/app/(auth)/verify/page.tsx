
"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { resendSignupVerification } from "@/app/actions/auth";

function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const email = searchParams.get("email")?.trim() ?? "";

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!email || code.length !== 6 || loading) return;

    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const supabase = createClient();

      const { error: verificationError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "signup",
      });

      if (verificationError) {
        setError(
          verificationError.message ||
            "The verification code is invalid or has expired.",
        );
        return;
      }

      setMessage("Your email has been verified successfully.");

      router.replace("/onboarding");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email || resending) return;

    setResending(true);
    setMessage(null);
    setError(null);

    try {
      const result = await resendSignupVerification(email);

      if (!result.success) {
        setError(
          result.error ??
            "We couldn't resend the verification code. Please try again.",
        );
        return;
      }

      setCode("");
      setMessage(
        "A new verification code has been sent. Please check your inbox.",
      );
    } catch {
      setError("Something went wrong. Please try again later.");
    } finally {
      setResending(false);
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
          Verify your email
        </h1>

        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the six-digit verification code we sent to your email address
          to activate your Elora account.
        </p>
      </div>

      {/* Email address */}

      {email ? (
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="mb-1 text-xs text-muted-foreground">
            Verification code sent to
          </p>

          <p className="break-all text-sm font-semibold">{email}</p>
        </div>
      ) : (
        <div
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
        >
          No email address was provided. Please return to registration.
        </div>
      )}

      {/* Verification form */}

      <form onSubmit={handleVerify} className="space-y-5">
        <div className="space-y-2 text-left">
          <label
            htmlFor="verification-code"
            className="text-sm font-medium"
          >
            Verification code
          </label>

          <input
            id="verification-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              setError(null);
            }}
            placeholder="000000"
            required
            disabled={loading || !email}
            className="h-14 w-full rounded-xl border border-border bg-surface px-4 text-center text-2xl font-bold tracking-[0.5em] text-foreground outline-none transition-colors placeholder:text-muted-foreground/40 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
          />

          <p className="text-xs text-muted-foreground">
            Enter the six-digit code from your verification email.
          </p>
        </div>

        <button
          type="submit"
          disabled={loading || !email || code.length !== 6}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle size={17} className="animate-spin" />
              Verifying...
            </>
          ) : (
            <>
              Verify email
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>

      {/* Instructions */}

      <div className="space-y-4 rounded-xl bg-surface-muted p-4 text-left">
        <div className="flex items-start gap-3">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" />

          <div>
            <p className="text-sm font-medium">Secure account verification</p>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Your email address must be verified before you can access your
              Elora account.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MailCheck size={18} className="mt-0.5 shrink-0 text-primary" />

          <div>
            <p className="text-sm font-medium">Can't find your code?</p>

            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Check your spam or junk folder. You can also request a new
              verification code below.
            </p>
          </div>
        </div>
      </div>

      {/* Success feedback */}

      {message && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 text-left text-sm text-foreground"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" />
          <p>{message}</p>
        </div>
      )}

      {/* Error feedback */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-left text-sm text-destructive"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Resend code */}

      {email && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Didn't receive the code?
          </p>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || loading}
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resending ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                Sending...
              </>
            ) : (
              "Resend verification code"
            )}
          </button>
        </div>
      )}

      {/* Navigation */}

      <div className="space-y-3">
        <Link
          href="/login"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
        >
          Continue to login
        </Link>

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
          <LoaderCircle size={24} className="animate-spin text-primary" />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
