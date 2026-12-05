import type { ReactNode } from "react";

import { MessageCircle } from "lucide-react";

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({
  children,
}: Readonly<AuthLayoutProps>) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 size-96 rounded-full bg-primary/5 blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-40 size-96 rounded-full bg-accent blur-3xl"
      />

      {/* Branding */}
      <header className="relative z-10 flex h-20 items-center px-5 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <MessageCircle size={22} />
          </div>

          <div>
            <p className="text-xl font-bold tracking-tight">
              Elora
            </p>

            <p className="text-[11px] text-muted-foreground">
              Stay connected
            </p>
          </div>
        </div>
      </header>

      {/* Authentication content */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-5 py-6 text-center">
        <p className="text-xs text-muted-foreground">
          Elora · Stay connected with the people who matter.
        </p>
      </footer>
    </div>
  );
}