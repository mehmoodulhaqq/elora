
/* ==========================================
   ELORA — SUPABASE SERVER CLIENT
   File #20
   ========================================== */

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types";


// ==========================================
// 1. ENVIRONMENT CONFIGURATION
// ==========================================

function getSupabaseEnvironment() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Supabase environment variables are missing. Check your .env.local file.",
    );
  }

  return {
    url,
    publishableKey,
  };
}


// ==========================================
// 2. SERVER CLIENT
// ==========================================

export async function createClient(): Promise<
  SupabaseClient<Database>
> {
  const { url, publishableKey } = getSupabaseEnvironment();

  const cookieStore = await cookies();

  return createServerClient<Database>(
    url,
    publishableKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },

        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            /*
              Server Components cannot write cookies.

              Session refresh must be handled by the
              Next.js Proxy integration. Route Handlers
              and Server Actions can write cookies.
            */
          }
        },
      },
    },
  );
}
