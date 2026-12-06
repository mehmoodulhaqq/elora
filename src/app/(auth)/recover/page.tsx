"use client";

import { useEffect, useState, type FormEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type RecoveryMode = "checking" | "request" | "update";

export default function RecoverPage() {
  const router = useRouter();

  const [mode, setMode] = useState<RecoveryMode>("checking");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setMode(data.session ? "update" : "request");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setMode(session ? "update" : "request");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleRequestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setMessage(null);

    const cleanEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;

      const redirectTo = new URL(
        "/auth/callback?next=/recover",
        appUrl,
      ).toString();

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        { redirectTo },
      );

      if (resetError) {
        throw resetError;
      }

      setMessage(
        "If an account exists for this email, a password reset link will be sent. Please check your inbox.",
      );
    } catch {
      setError("We couldn't send the reset email. Please try again later.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setMessage(null);

    if (password.length < 8) {
      setError("Your new password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      setMessage("Your password has been updated.");

      await supabase.auth.signOut();

      router.replace("/login");
      router.refresh();
    } catch {
      setError(
        "We couldn't update your password. Your reset link may have expired. Please request another one.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (mode === "checking") {
    return (
      <div
        role="status"
        aria-label="Checking password recovery session"
        className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-[28px] border border-border/80 bg-surface/90 px-6 text-center shadow-sm"
      >
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <LoaderCircle size={25} className="animate-spin" />
        </div>

        <div className="space-y-1">
          <p className="font-semibold text-foreground">One moment</p>
          <p className="text-sm text-muted-foreground">
            Checking your password recovery link...
          </p>
        </div>
      </div>
    );
  }

  const isRequestMode = mode === "request";

  return (
    <div className="mx-auto w-full max-w-[440px] space-y-6">
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-[68px] items-center justify-center rounded-[22px] border border-primary/15 bg-primary/10 text-primary shadow-sm shadow-primary/5">
          {isRequestMode ? (
            <Mail size={29} strokeWidth={1.8} />
          ) : (
            <LockKeyhole size={29} strokeWidth={1.8} />
          )}
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <span className="size-1.5 rounded-full bg-primary" />
            Account recovery
          </div>

          <h1 className="text-[1.8rem] font-bold tracking-[-0.04em] text-foreground sm:text-3xl">
            {isRequestMode
              ? "Forgot your password?"
              : "Create a new password"}
          </h1>

          <p className="mx-auto max-w-[340px] text-sm leading-6 text-muted-foreground">
            {isRequestMode
              ? "It happens. Enter the email linked to your Elora account and we'll send you a secure reset link."
              : "You're almost back in. Choose a strong new password for your Elora account."}
          </p>
        </div>
      </div>

      <section className="rounded-[26px] border border-border/80 bg-surface p-5 shadow-[0_12px_36px_rgba(91,45,65,0.06)] sm:p-7">
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-surface-muted/70 p-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {isRequestMode ? (
              <ShieldCheck size={19} />
            ) : (
              <LockKeyhole size={19} />
            )}
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {isRequestMode ? "Secure password reset" : "Choose a secure password"}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              {isRequestMode
                ? "We'll only use your email to send the recovery link."
                : "Use at least 8 characters to protect your account."}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3.5 text-sm text-destructive"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p className="leading-5">{error}</p>
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mb-5 flex items-start gap-3 rounded-xl border border-success/20 bg-success/5 p-3.5 text-sm text-foreground"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
            <p className="leading-5">{message}</p>
          </div>
        )}

        {isRequestMode ? (
          <form onSubmit={handleRequestReset} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="text-sm font-semibold text-foreground"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />

                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  disabled={loading}
                  className="h-[50px] w-full rounded-xl border border-input bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/75 hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition hover:bg-primary-hover hover:shadow-md hover:shadow-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Sending reset link...
                </>
              ) : (
                <>
                  Send reset link
                  <ArrowLeft size={16} className="rotate-180" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUpdatePassword} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="password"
                className="text-sm font-semibold text-foreground"
              >
                New password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />

                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  disabled={loading}
                  className="h-[50px] w-full rounded-xl border border-input bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/75 hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="confirmPassword"
                className="text-sm font-semibold text-foreground"
              >
                Confirm new password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />

                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter your password again"
                  disabled={loading}
                  className="h-[50px] w-full rounded-xl border border-input bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/75 hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition hover:bg-primary-hover hover:shadow-md hover:shadow-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Updating password...
                </>
              ) : (
                <>
                  Update password
                  <ArrowLeft size={16} className="rotate-180" />
                </>
              )}
            </button>
          </form>
        )}
      </section>

      <div className="space-y-3 text-center">
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-primary/5 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft size={16} />
          Back to login
        </Link>

        <p className="text-xs leading-5 text-muted-foreground">
          Need help getting back into Elora? Your account security comes first.
        </p>
      </div>
    </div>
  );
}