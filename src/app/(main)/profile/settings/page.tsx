
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Settings2 } from "lucide-react";

import SettingsScreen from "@/components/settings-screen";
import { createClient } from "@/lib/supabase/server";
import type { UserPreferences } from "@/types";

type SettingsPreferences = Pick<
  UserPreferences,
  | "theme_id"
  | "reduced_motion"
  | "animations_enabled"
  | "online_status_visibility"
  | "last_seen_visibility"
  | "read_receipts_enabled"
  | "story_default_audience"
>;

export default async function ProfileSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }

  // Load profile existence and preferences concurrently.
  const [profileResult, preferencesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle(),

    supabase
      .from("user_preferences")
      .select(
        "theme_id, reduced_motion, animations_enabled, online_status_visibility, last_seen_visibility, read_receipts_enabled, story_default_audience",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (profileResult.error) {
    console.error("Settings profile lookup failed:", profileResult.error);
    throw new Error("Your account could not be loaded.");
  }

  if (!profileResult.data) {
    redirect("/onboarding");
  }

  if (preferencesResult.error) {
    console.error("Settings lookup failed:", preferencesResult.error);
    throw new Error("Your settings could not be loaded.");
  }

  const saved = preferencesResult.data;

  const preferences: SettingsPreferences = {
    theme_id: saved?.theme_id ?? "default",
    reduced_motion: saved?.reduced_motion ?? false,
    animations_enabled: saved?.animations_enabled ?? true,
    online_status_visibility:
      saved?.online_status_visibility ?? "everyone",
    last_seen_visibility: saved?.last_seen_visibility ?? "everyone",
    read_receipts_enabled: saved?.read_receipts_enabled ?? true,
    story_default_audience:
      saved?.story_default_audience ?? "friends",
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-5 lg:p-8">
      <header className="space-y-4">
        <Link
          href="/profile"
          className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft size={15} />
          Back to profile
        </Link>

        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Settings2 size={20} />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Your account
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Settings
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Personalize your Elora experience and manage your privacy.
            </p>
          </div>
        </div>
      </header>

      <SettingsScreen
        userId={user.id}
        preferences={preferences}
      />
    </main>
  );
}
