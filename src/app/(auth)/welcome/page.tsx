import Link from "next/link";

import {
  ArrowRight,
  MessageCircle,
  ShieldCheck,
  Users,
} from "lucide-react";

export default function WelcomePage() {
  return (
    <div className="space-y-8">
      {/* Introduction */}
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-primary/10 text-primary">
          <MessageCircle size={38} strokeWidth={1.7} />
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome to Elora
          </h1>

          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-base">
            A place to connect, communicate and share moments
            with the people who matter.
          </p>
        </div>
      </div>

      {/* Feature highlights */}
      <div className="space-y-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Users size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold">
              Stay connected
            </p>

            <p className="text-xs text-muted-foreground">
              Chat with friends and create groups.
            </p>
          </div>
        </div>

        <div className="h-px bg-border" />

        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <ShieldCheck size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold">
              Your account, your space
            </p>

            <p className="text-xs text-muted-foreground">
              Personalize your experience and preferences.
            </p>
          </div>
        </div>
      </div>

      {/* Authentication actions */}
      <div className="space-y-3">
        <Link
          href="/register"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Create an account
          <ArrowRight size={17} />
        </Link>

        <Link
          href="/login"
          className="flex w-full items-center justify-center rounded-xl border border-border bg-surface px-5 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Log in
        </Link>
      </div>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        By continuing, you agree to use Elora responsibly and
        respect the privacy of other users.
      </p>
    </div>
  );
}