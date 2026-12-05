/* ==========================================
   ELORA — PROFILE SETTINGS ROUTE
   File #53
   ========================================== */

import { notFound, redirect } from "next/navigation";

import ProfileSettings from "@/components/profile-settings";

import { createClient } from "@/lib/supabase/server";

import type {
  Profile,
  UserPreferences,
} from "@/types";


// ==========================================
// 1. ROUTE CONFIGURATION
// ==========================================

interface ProfileSectionPageProps {
  params: Promise<{
    section: string;
  }>;
}

const PROFILE_SECTIONS = {
  settings: {
    title: "Profile & Settings",
    description: "Manage your profile, appearance and privacy.",
  },
  account: {
    title: "Account",
    description: "Manage your personal profile information.",
  },
  appearance: {
    title: "Appearance",
    description: "Customize the look and feel of Elora.",
  },
  privacy: {
    title: "Privacy",
    description: "Control your visibility and privacy preferences.",
  },
  notifications: {
    title: "Notifications",
    description: "Manage your notification-related preferences.",
  },
} as const;

type ProfileSection = keyof typeof PROFILE_SECTIONS;


// ==========================================
// 2. PAGE
// ==========================================

export default async function ProfileSectionPage({
  params,
}: ProfileSectionPageProps) {
  const { section } = await params;

  if (
    !Object.prototype.hasOwnProperty.call(
      PROFILE_SECTIONS,
      section,
    )
  ) {
    notFound();
  }

  const selectedSection = section as ProfileSection;
  const sectionDetails = PROFILE_SECTIONS[selectedSection];

  // ----------------------------------------
  // Authenticate user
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
  // Load profile
  // ----------------------------------------

  const {
    data: profileData,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Profile settings query failed:", profileError);

    throw new Error("Your profile settings could not be loaded.");
  }

  if (!profileData) {
    redirect("/onboarding");
  }

  const profile = profileData as Profile;


  // ----------------------------------------
  // Load user preferences
  // ----------------------------------------

  const {
    data: preferencesData,
    error: preferencesError,
  } = await supabase
    .from("user_preferences")
    .select(
      [
        "theme_id",
        "reduced_motion",
        "animations_enabled",
        "online_status_visibility",
        "last_seen_visibility",
        "read_receipts_enabled",
        "story_default_audience",
      ].join(", "),
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (preferencesError) {
    console.error(
      "User preferences query failed:",
      preferencesError,
    );

    throw new Error("Your preferences could not be loaded.");
  }


  // ----------------------------------------
  // Apply safe defaults
  // ----------------------------------------

  const preferences: Pick<
    UserPreferences,
    | "theme_id"
    | "reduced_motion"
    | "animations_enabled"
    | "online_status_visibility"
    | "last_seen_visibility"
    | "read_receipts_enabled"
    | "story_default_audience"
  > = {
    theme_id: preferencesData?.theme_id ?? "default",
    reduced_motion: preferencesData?.reduced_motion ?? false,
    animations_enabled:
      preferencesData?.animations_enabled ?? true,
    online_status_visibility:
      preferencesData?.online_status_visibility ?? "everyone",
    last_seen_visibility:
      preferencesData?.last_seen_visibility ?? "everyone",
    read_receipts_enabled:
      preferencesData?.read_receipts_enabled ?? true,
    story_default_audience:
      preferencesData?.story_default_audience ?? "friends",
  };


  // ----------------------------------------
  // Create signed media URLs
  // ----------------------------------------

  const { createSignedStorageUrl, STORAGE_BUCKETS } =
    await import("@/lib/storage");

  let avatarUrl: string | null = null;
  let bannerUrl: string | null = null;

  if (profile.avatar_path) {
    try {
      const result = await createSignedStorageUrl(
        supabase,
        STORAGE_BUCKETS.avatars,
        profile.avatar_path,
        3600,
      );

      avatarUrl = result.signedUrl;
    } catch (error) {
      console.error("Profile avatar URL failed:", error);
    }
  }

  if (profile.banner_path) {
    try {
      const result = await createSignedStorageUrl(
        supabase,
        STORAGE_BUCKETS.banners,
        profile.banner_path,
        3600,
      );

      bannerUrl = result.signedUrl;
    } catch (error) {
      console.error("Profile banner URL failed:", error);
    }
  }


  // ----------------------------------------
  // Render settings
  // ----------------------------------------

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-3 sm:p-5 lg:p-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Your account
        </p>

        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          {sectionDetails.title}
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          {sectionDetails.description}
        </p>
      </header>

      <nav
        aria-label="Profile settings sections"
        className="flex flex-wrap gap-2"
      >
        {Object.entries(PROFILE_SECTIONS).map(
          ([key, details]) => (
            <a
              key={key}
              href={`/profile/${key}`}
              aria-current={
                selectedSection === key ? "page" : undefined
              }
              className={[
                "rounded-xl border px-3 py-2 text-xs font-medium transition",
                selectedSection === key
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-border bg-surface text-muted-foreground hover:bg-surface-muted",
              ].join(" ")}
            >
              {details.title}
            </a>
          ),
        )}
      </nav>

      <ProfileSettings
        profile={profile}
        preferences={preferences}
        avatarUrl={avatarUrl}
        bannerUrl={bannerUrl}
      />
    </main>
  );
}