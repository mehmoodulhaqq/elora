
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { completeOnboarding } from "@/app/actions/account";

export default function OnboardingPage() {
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");

  const [checkingUser, setCheckingUser] = useState(true);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const supabase = createClient();

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const metadata = user.user_metadata ?? {};

        const suggestedName =
          metadata.full_name ??
          metadata.name ??
          metadata.display_name ??
          "";

        setDisplayName(
          typeof suggestedName === "string"
            ? suggestedName.slice(0, 40)
            : "",
        );

        setCheckingUser(false);
      } catch {
        if (!active) return;

        setError(
          "We couldn't load your account. Please try again.",
        );

        setCheckingUser(false);
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (loading) return;

    setError(null);

    const cleanDisplayName = displayName.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (cleanDisplayName.length < 2) {
      setError(
        "Your display name must contain at least 2 characters.",
      );
      return;
    }

    if (
      cleanUsername.length < 3 ||
      cleanUsername.length > 24 ||
      !/^[a-z0-9_]+$/.test(cleanUsername)
    ) {
      setError(
        "Your username must be 3–24 characters and contain only lowercase letters, numbers or underscores.",
      );
      return;
    }

    setLoading(true);

    try {
      const result = await completeOnboarding({
        displayName: cleanDisplayName,
        username: cleanUsername,
      });

      if (!result.success) {
        setError(
          result.error ??
            "We couldn't complete your profile. Please try again.",
        );
        return;
      }

      router.replace("/chats");
      router.refresh();
    } catch {
      setError(
        "Something went wrong while setting up your account.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkingUser) {
    return (
      <div
        className="flex justify-center py-12"
        role="status"
        aria-label="Loading account"
      >
        <LoaderCircle
          size={26}
          className="animate-spin text-primary"
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="space-y-3 text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <UserRound size={30} />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Make it yours
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Set up your Elora profile so friends can recognize
            and connect with you.
          </p>
        </div>
      </div>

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

      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        <div className="space-y-2">
          <label
            htmlFor="displayName"
            className="text-sm font-medium"
          >
            Display name
          </label>

          <input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={40}
            value={displayName}
            onChange={(event) =>
              setDisplayName(event.target.value)
            }
            placeholder="Your name"
            disabled={loading}
            className="w-full rounded-xl border border-input bg-surface px-4 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
          />

          <p className="text-xs text-muted-foreground">
            This is the name other people will see.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="username"
            className="text-sm font-medium"
          >
            Username
          </label>

          <div className="flex items-center rounded-xl border border-input bg-surface px-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <span className="text-sm text-muted-foreground">
              @
            </span>

            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_]+"
              value={username}
              onChange={(event) =>
                setUsername(
                  event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, "")
                    .slice(0, 24),
                )
              }
              placeholder="yourusername"
              disabled={loading}
              className="w-full bg-transparent py-3 pl-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-60"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            3–24 characters. Use lowercase letters, numbers
            and underscores.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound size={19} />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {displayName.trim() || "Your display name"}
              </p>

              <p className="truncate text-xs text-muted-foreground">
                @{username || "yourusername"}
              </p>
            </div>

            <CheckCircle2
              size={18}
              className="ml-auto shrink-0 text-primary"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
              Setting up your profile...
            </>
          ) : (
            "Continue to Elora"
          )}
        </button>
      </form>
    </div>
  );
}
