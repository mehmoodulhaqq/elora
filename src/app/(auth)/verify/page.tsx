
"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
  Sparkles,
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

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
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
    <div className="mx-auto w-full max-w-md space-y-6">
      {/* Intro */}
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-primary/15 bg-primary/10 text-primary shadow-sm">
          <MailCheck size={30} strokeWidth={1.8} />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-primary">
            <Sparkles size={13} />
            ONE QUICK STEP
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-[2.1rem]">
            Verify your email
          </h1>

          <p className="mx-auto max-w-sm text-sm leading-6 text-muted-foreground">
            Enter the six-digit code we sent you to activate your Elora
            account.
          </p>
        </div>
      </div>

      {/* Main verification surface */}
      <div className="rounded-3xl border border-border/80 bg-surface p-5 shadow-md shadow-primary/[0.04] sm:p-6">
        <div className="space-y-5">
          {email ? (
            <div className="flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-4 text-left">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MailCheck size={19} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  CODE SENT TO
                </p>
                <p className="break-all text-sm font-semibold text-foreground">
                  {email}
                </p>
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-left text-sm text-destructive"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>No email address was provided. Please return to registration.</p>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="verification-code"
                className="text-xs font-semibold text-foreground"
              >
                Six-digit verification code
              </label>

              <input
                id="verification-code"
                name="verification-code"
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
                aria-describedby="verification-code-hint"
                className="h-16 w-full rounded-xl border border-input bg-surface-muted px-4 text-center font-mono text-2xl font-bold tracking-[0.45em] text-foreground outline-none transition-all placeholder:text-muted-foreground/40 hover:border-primary/35 focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
              />

              <div className="flex items-center justify-between gap-3">
                <p id="verification-code-hint" className="text-xs text-muted-foreground">
                  Enter the code from your inbox.
                </p>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {code.length}/6
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email || code.length !== 6}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/15 transition-all hover:-translate-y-0.5 hover:opacity-95 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Verify email
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </>
              )}
            </button>
          </form>

          {/* Feedback */}
          {message && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-success/20 bg-success/5 p-3.5 text-left text-sm text-foreground"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
              <p className="leading-5">{message}</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-left text-sm text-destructive"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p className="leading-5">{error}</p>
            </div>
          )}
        </div>
      </div>

      {/* Help and resend */}
      <div className="space-y-4 rounded-2xl border border-border/70 bg-surface-muted/70 p-4">
        <div className="flex items-start gap-3 text-left">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              Your account, protected
            </p>
            <p className="text-xs leading-5 text-muted-foreground">
              Verifying your email helps keep your Elora account secure.
            </p>
          </div>
        </div>

        <div className="h-px bg-border/80" />

        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            Didn&apos;t receive the code?
          </p>
          {email ? (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending || loading}
              className="mt-1 inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary transition-colors hover:underline hover:underline-offset-4 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resending ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />
                  Sending a new code...
                </>
              ) : (
                "Resend verification code"
              )}
            </button>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Return to registration to enter your email address.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Also check your spam or junk folder.
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="space-y-3 text-center">
        <Link
          href="/login"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 py-3.5 text-sm font-semibold text-foreground transition-all hover:border-primary/30 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Continue to login
        </Link>

        <div className="flex items-center justify-center gap-4 text-xs">
          <Link
            href="/register"
            className="font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Back to registration
          </Link>
          <span aria-hidden="true" className="text-border">•</span>
          <Link
            href="/welcome"
            className="font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Welcome page
          </Link>
        </div>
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
