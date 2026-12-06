
/* ==========================================
   ELORA — AUTHENTICATED APP LAYOUT
   File #26 — Rose Editorial foundation
   ========================================== */

import type { ReactNode } from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import AppShell from "@/components/app-shell";
import MainLoading from "@/app/(main)/loading";

import { getThemeOrFallback } from "@/lib/appearance";
import { getAuthContext } from "@/lib/supabase/auth";

interface MainLayoutProps {
  children: ReactNode;
}

/* ==========================================
   AUTHENTICATED APPLICATION LAYOUT
   ========================================== */

export default function MainLayout({
  children,
}: Readonly<MainLayoutProps>) {
  return (
    <Suspense fallback={<MainLoading />}>
      <AuthenticatedLayout>{children}</AuthenticatedLayout>
    </Suspense>
  );
}

async function AuthenticatedLayout({
  children,
}: Readonly<MainLayoutProps>) {
  // Authenticate the current user.
  const { supabase, user, error: authError } = await getAuthContext();

  if (authError || !user) {
    redirect("/welcome");
  }

  // Load the user's saved appearance preferences.
  const { data: preferences } = await supabase
    .from("user_preferences")
    .select("theme_id, reduced_motion, animations_enabled")
    .eq("user_id", user.id)
    .maybeSingle();

  // Resolve the active theme and motion preferences.
  const themeId = getThemeOrFallback(preferences?.theme_id);

  const reducedMotion = preferences?.reduced_motion ?? false;
  const animationsEnabled = preferences?.animations_enabled ?? true;

  const motionDisabled = reducedMotion || !animationsEnabled;

  return (
    <div
      data-theme={themeId}
      data-reduced-motion={String(motionDisabled)}
      className="min-h-dvh bg-background text-foreground antialiased"
    >
      <AppShell userId={user.id}>{children}</AppShell>
    </div>
  );
}
