
import Link from "next/link";

import {
  ArrowRight,
  MailCheck,
  ShieldCheck,
} from "lucide-react";


/* ==========================================
   ELORA — EMAIL VERIFICATION PAGE
   File #30
   ========================================== */

interface VerifyPageProps {
  searchParams: Promise<{
    email?: string;
  }>;
}


export default async function VerifyPage({
  searchParams,
}: VerifyPageProps) {
  const params = await searchParams;

  const email = params.email?.trim() ?? "";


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
