
/* ==========================================
   ELORA — SUPABASE BROWSER CLIENT
   File #19
   ========================================== */

import { createBrowserClient } from "@supabase/ssr";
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
// 2. BROWSER CLIENT
// ==========================================

let browserClient: SupabaseClient<Database> | undefined;


export function createClient(): SupabaseClient<Database> {
  if (typeof window === "undefined") {
    throw new Error(
      "The Supabase browser client can only be created in the browser.",
    );
  }

  if (!browserClient) {
    const { url, publishableKey } = getSupabaseEnvironment();

    browserClient = createBrowserClient<Database>(
      url,
      publishableKey,
    );
  }

  return browserClient;
}
