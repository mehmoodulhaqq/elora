
import Link from "next/link";

import {
  ArrowRight,
  MessageCircle,
  ShieldCheck,
  Users,
  Sparkles,
  Heart,
  MoreHorizontal,
  Check,
} from "lucide-react";

const features = [
  {
    icon: MessageCircle,
    title: "Meaningful conversations",
    description: "Keep up with the people who matter.",
  },
  {
    icon: Users,
    title: "A place to connect",
    description: "Discover people and build connections.",
  },
  {
    icon: ShieldCheck,
    title: "Your space, your control",
    description: "Make your experience feel like yours.",
  },
];

export default function WelcomePage() {
  return (
    <div className="space-y-9">
      {/* Hero */}
      <section className="space-y-5 text-center">
        <div className="relative mx-auto flex size-20 items-center justify-center rounded-[1.75rem] bg-primary/10 text-primary shadow-sm ring-1 ring-primary/10">
          <MessageCircle size={37} strokeWidth={1.8} />
          <span className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-full border-4 border-background bg-primary text-primary-foreground">
            <Heart size={12} fill="currentColor" />
          </span>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary">
            <Sparkles size={13} />
            A little closer, every day
          </div>

          <h1 className="text-4xl font-bold tracking-tight sm:text-[2.75rem]">
            Your conversations,
            <span className="block text-primary">closer.</span>
          </h1>

          <p className="mx-auto max-w-sm text-sm leading-7 text-muted-foreground sm:text-base">
            A space to share moments, stay in touch, and make every
            conversation feel a little more personal.
          </p>
        </div>
      </section>

      {/* Conversation preview */}
      <section
        aria-label="Conversation preview"
        className="relative overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-sm"
      >
        <div className="absolute -right-12 -top-16 size-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-16 -left-12 size-40 rounded-full bg-primary/5 blur-3xl" />

        <div className="relative space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">A little moment</p>
              <p className="text-xs text-muted-foreground">
                Conversations that bring us closer
              </p>
            </div>

            <div className="flex size-9 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
              <MoreHorizontal size={19} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-end gap-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                A
              </div>
              <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-secondary px-4 py-3">
                <p className="text-sm">Hey! How has your day been?</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  10:42 AM
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <div className="max-w-[82%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-primary-foreground">
                <p className="text-sm">
                  Pretty good! It&apos;s even better now.
                </p>
                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
                  10:43 AM
                  <Check size={12} />
                </div>
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                A
              </div>
              <div className="rounded-2xl rounded-bl-md bg-secondary px-4 py-3">
                <p className="text-sm">That&apos;s what I like to hear ✨</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  10:44 AM
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2.5">
            <MessageCircle size={16} className="text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              Every conversation starts somewhere...
            </span>
          </div>
        </div>
      </section>

      {/* Feature highlights */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold tracking-tight">
            More than just messages
          </h2>
          <p className="text-xs text-muted-foreground">
            Everything starts with a connection.
          </p>
        </div>

        <div className="space-y-4">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/10">
                <Icon size={19} strokeWidth={1.9} />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Authentication actions */}
      <section className="space-y-3">
        <Link
          href="/register"
          className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-4 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/15 transition-all hover:-translate-y-0.5 hover:opacity-95 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Create your account
          <ArrowRight
            size={17}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>

        <Link
          href="/login"
          className="flex w-full items-center justify-center rounded-2xl border border-border bg-surface px-5 py-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          I already have an account
        </Link>
      </section>

      <p className="mx-auto max-w-xs text-center text-[11px] leading-relaxed text-muted-foreground">
        By continuing, you agree to use Elora responsibly and respect the
        privacy of others.
      </p>
    </div>
  );
}