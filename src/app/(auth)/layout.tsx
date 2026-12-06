
import type { ReactNode } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";

interface AuthLayoutProps {
  children: ReactNode;
}

/* ==========================================
   ELORA — AUTHENTICATION LAYOUT
   Rose Editorial design
   ========================================== */

export default function AuthLayout({
  children,
}: Readonly<AuthLayoutProps>) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Ambient background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-48 -z-10 size-[480px] rounded-full bg-primary/[0.07] blur-[100px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-52 -right-40 -z-10 size-[520px] rounded-full bg-accent/70 blur-[110px]"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,var(--background)_0%,transparent_75%)] opacity-80"
      />

      {/* Brand header */}
      <header className="relative z-10 flex h-[76px] shrink-0 items-center justify-between px-5 sm:h-[88px] sm:px-8 lg:px-12">
        <Link
          href="/welcome"
          aria-label="Elora home"
          className="group inline-flex items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        >
          <span className="flex size-10 items-center justify-center rounded-[14px] bg-primary text-primary-foreground shadow-md shadow-primary/15 transition-transform duration-200 group-hover:-translate-y-0.5 sm:size-11">
            <MessageCircle
              size={22}
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </span>

          <span className="flex flex-col">
            <span className="text-[21px] font-semibold tracking-[-0.055em] text-foreground">
              Elora
            </span>
            <span className="mt-[-2px] text-[10px] font-medium tracking-[0.12em] text-muted-foreground">
              STAY CONNECTED
            </span>
          </span>
        </Link>

        <span className="hidden text-xs font-medium text-muted-foreground sm:block">
          A space for your people
        </span>
      </header>

      {/* Authentication content */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-5 sm:px-6 sm:pb-14 sm:pt-8">
        <div className="w-full max-w-[440px]">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 shrink-0 px-5 pb-6 pt-2 sm:pb-7">
        <p className="text-center text-[11px] leading-relaxed text-muted-foreground/80">
          Elora <span className="mx-1.5 opacity-50">·</span>
          Stay close to the people who matter.
        </p>
      </footer>
    </div>
  );
}
