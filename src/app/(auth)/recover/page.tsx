
"use client";

import { useEffect, useState, type FormEvent } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  Mail,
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

  async function handleRequestReset(
    event: FormEvent<HTMLFormElement>,
  ) {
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

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ||
        window.location.origin;

      const redirectTo = new URL(
        "/auth/callback?next=/recover",
        appUrl,
      ).toString();

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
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
      setError(
        "We couldn't send the reset email. Please try again later.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePassword(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);
    setMessage(null);

    if (password.length < 8) {
      setError(
        "Your new password must contain at least 8 characters.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error: updateError } =
        await supabase.auth.updateUser({ password });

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
      <div className="flex justify-center py-12">
        <LoaderCircle
          size={26}
          className="animate-spin text-primary"
          aria-label="Checking recovery session"
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          {mode === "request" ? (
            <Mail size={30} />
          ) : (
            <CheckCircle2 size={30} />
          )}
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          {mode === "request"
            ? "Reset your password"
            : "Create a new password"}
        </h1>

        <p className="text-sm leading-relaxed text-muted-foreground">
          {mode === "request"
            ? "Enter the email address associated with your Elora account. We'll send you a password reset link."
            : "Choose a new password for your Elora account."}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-foreground"
        >
          <CheckCircle2
            size={18}
            className="mt-0.5 shrink-0 text-primary"
          />
          <p>{message}</p>
        </div>
      )}

      {mode === "request" ? (
        <form
          onSubmit={handleRequestReset}
          className="space-y-4"
        >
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
              disabled={loading}
              className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle size={18} className="animate-spin" />
                Sending reset link...
              </>
            ) : (
              "Send reset link"
            )}
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleUpdatePassword}
          className="space-y-4"
        >
          <div className="space-y-2">
            <label
              htmlFor="password"
              className="text-sm font-medium"
            >
              New password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              placeholder="At least 8 characters"
              disabled={loading}
              className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="confirmPassword"
              className="text-sm font-medium"
            >
              Confirm new password
            </label>

            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              placeholder="Enter your password again"
              disabled={loading}
              className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle size={18} className="animate-spin" />
                Updating password...
              </>
            ) : (
              "Update password"
            )}
          </button>
        </form>
      )}

      <Link
        href="/login"
        className="flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} />
        Back to login
      </Link>
    </div>
  );
}
