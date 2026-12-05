
/* ==========================================
   ELORA — AUTHENTICATED APP LAYOUT
   File #26
   ========================================== */

import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import AppShell from "@/components/app-shell";

import { getThemeOrFallback } from "@/lib/appearance";

import { createClient } from "@/lib/supabase/server";


// ==========================================
// 1. LAYOUT PROPS
// ==========================================

interface MainLayoutProps {
  children: ReactNode;
}


// ==========================================
// 2. AUTHENTICATED APPLICATION LAYOUT
// ==========================================

export default async function MainLayout({
  children,
}: Readonly<MainLayoutProps>) {

  // ----------------------------------------
  // Authenticate the current user
  // ----------------------------------------

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }


  // ----------------------------------------
  // Load the user's appearance preferences
  // ----------------------------------------

  const {
    data: preferences,
  } = await supabase
    .from("user_preferences")
    .select(
      "theme_id, reduced_motion, animations_enabled",
    )
    .eq("user_id", user.id)
    .maybeSingle();


  // ----------------------------------------
  // Resolve appearance settings
  // ----------------------------------------

  const themeId = getThemeOrFallback(
    preferences?.theme_id,
  );

  const reducedMotion =
    preferences?.reduced_motion ?? false;

  const animationsEnabled =
    preferences?.animations_enabled ?? true;

  const motionDisabled =
    reducedMotion || !animationsEnabled;


  // ----------------------------------------
  // Render authenticated application
  // ----------------------------------------

  return (
    <div
      data-theme={themeId}
      data-reduced-motion={String(motionDisabled)}
      className="min-h-screen"
    >
      <AppShell>
        {children}
      </AppShell>
    </div>
  );
}
