"use client";

/* ==========================================
   ELORA — PROFILE SETTINGS COMPONENT
   File #52
   ========================================== */

import {
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { useRouter } from "next/navigation";

import {
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  Save,
  UserRound,
} from "lucide-react";

import {
  THEMES,
  type ThemeId,
} from "@/lib/appearance";

import {
  isValidUsername,
  normalizePlainText,
  normalizeUsername,
} from "@/lib/security";

import {
  createClient,
} from "@/lib/supabase/client";

import {
  uploadAvatarAction,
  uploadBannerAction,
} from "@/app/actions/media";

import type {
  Profile,
  UserPreferences,
} from "@/types";


// ==========================================
// 1. COMPONENT PROPS
// ==========================================

interface ProfileSettingsProps {
  profile: Profile;

  preferences: Pick<
    UserPreferences,
    | "theme_id"
    | "reduced_motion"
    | "animations_enabled"
    | "online_status_visibility"
    | "last_seen_visibility"
    | "read_receipts_enabled"
    | "story_default_audience"
  >;

  avatarUrl: string | null;
  bannerUrl: string | null;
}


// ==========================================
// 2. TYPES
// ==========================================

type VisibilityOption = "everyone" | "friends" | "nobody";

type StoryAudienceOption = "everyone" | "friends";


// ==========================================
// 3. REUSABLE SETTING ROW
// ==========================================

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {title}
        </p>

        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>

      <div className="shrink-0 sm:min-w-[190px]">
        {children}
      </div>
    </div>
  );
}


// ==========================================
// 4. SELECT CONTROL
// ==========================================

function SettingSelect({
  value,
  onChange,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly {
    value: string;
    label: string;
  }[];
  disabled?: boolean;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className="h-10 w-full rounded-xl border border-input bg-surface-muted px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-50"
    >
      {options.map((option) => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}


// ==========================================
// 5. MAIN COMPONENT
// ==========================================

export default function ProfileSettings({
  profile,
  preferences,
  avatarUrl: initialAvatarUrl,
  bannerUrl: initialBannerUrl,
}: ProfileSettingsProps) {
  const router = useRouter();

  // ----------------------------------------
  // Profile state
  // ----------------------------------------

  const [displayName, setDisplayName] = useState(
    profile.display_name ?? "",
  );

  const [username, setUsername] = useState(
    profile.username ?? "",
  );

  const [about, setAbout] = useState(
    profile.about ?? "",
  );

  const [avatarUrl, setAvatarUrl] = useState(
    initialAvatarUrl,
  );

  const [bannerUrl, setBannerUrl] = useState(
    initialBannerUrl,
  );


  // ----------------------------------------
  // Appearance state
  // ----------------------------------------

  const [themeId, setThemeId] = useState(
    preferences.theme_id ?? "default",
  );

  const [reducedMotion, setReducedMotion] = useState(
    preferences.reduced_motion,
  );

  const [animationsEnabled, setAnimationsEnabled] = useState(
    preferences.animations_enabled,
  );


  // ----------------------------------------
  // Privacy state
  // ----------------------------------------

  const [onlineVisibility, setOnlineVisibility] =
    useState<VisibilityOption>(
      preferences.online_status_visibility as VisibilityOption,
    );

  const [lastSeenVisibility, setLastSeenVisibility] =
    useState<VisibilityOption>(
      preferences.last_seen_visibility as VisibilityOption,
    );

  const [readReceipts, setReadReceipts] = useState(
    preferences.read_receipts_enabled,
  );

  const [storyAudience, setStoryAudience] =
    useState<StoryAudienceOption>(
      preferences.story_default_audience === "everyone"
        ? "everyone"
        : "friends",
    );


  // ----------------------------------------
  // UI state
  // ----------------------------------------

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const [profileMessage, setProfileMessage] =
    useState<string | null>(null);

  const [preferencesMessage, setPreferencesMessage] =
    useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);


  // ========================================
  // 6. SAVE PROFILE INFORMATION
  // ========================================

  async function handleSaveProfile(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);
    setProfileMessage(null);

    const safeDisplayName = normalizePlainText(
      displayName,
      40,
    );

    const safeUsername = normalizeUsername(username);

    const safeAbout = normalizePlainText(
      about,
      160,
    );

    if (safeDisplayName.length < 2) {
      setError("Your display name must contain at least two characters.");
      return;
    }

    if (
      safeUsername.length > 0 &&
      !isValidUsername(safeUsername)
    ) {
      setError(
        "Your username must be 3–24 characters and contain only lowercase letters, numbers or underscores.",
      );
      return;
    }

    setSavingProfile(true);

    try {
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          display_name: safeDisplayName,
          username: safeUsername || null,
          about: safeAbout || null,
        })
        .eq("id", profile.id);

      if (updateError) {
        console.error("Profile update failed:", updateError);

        setError(
          updateError.code === "23505"
            ? "That username is already taken."
            : "Your profile could not be saved.",
        );

        return;
      }

      setDisplayName(safeDisplayName);
      setUsername(safeUsername);
      setAbout(safeAbout);

      setProfileMessage("Your profile has been updated.");

      router.refresh();
    } catch (saveError) {
      console.error("Profile update failed:", saveError);
      setError("Your profile could not be saved.");
    } finally {
      setSavingProfile(false);
    }
  }


  // ========================================
  // 7. UPLOAD AVATAR
  // ========================================

  async function handleAvatarChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) {
      return;
    }

    setError(null);
    setProfileMessage(null);
    setUploadingAvatar(true);

    try {
      const result = await uploadAvatarAction(file);

      if (!result.success || !result.data) {
        setError(
          result.error ?? "Your profile picture could not be uploaded.",
        );
        return;
      }

      setAvatarUrl(result.data.url);
      setProfileMessage("Your profile picture has been updated.");

      router.refresh();
    } catch (uploadError) {
      console.error("Avatar upload failed:", uploadError);
      setError("Your profile picture could not be uploaded.");
    } finally {
      setUploadingAvatar(false);
    }
  }


  // ========================================
  // 8. UPLOAD BANNER
  // ========================================

  async function handleBannerChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) {
      return;
    }

    setError(null);
    setProfileMessage(null);
    setUploadingBanner(true);

    try {
      const result = await uploadBannerAction(file);

      if (!result.success || !result.data) {
        setError(
          result.error ?? "Your profile banner could not be uploaded.",
        );
        return;
      }

      setBannerUrl(result.data.url);
      setProfileMessage("Your profile banner has been updated.");

      router.refresh();
    } catch (uploadError) {
      console.error("Banner upload failed:", uploadError);
      setError("Your profile banner could not be uploaded.");
    } finally {
      setUploadingBanner(false);
    }
  }


  // ========================================
  // 9. SAVE PREFERENCES
  // ========================================

  async function handleSavePreferences() {
    setError(null);
    setPreferencesMessage(null);

    setSavingPreferences(true);

    try {
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("user_preferences")
        .update({
          theme_id: themeId,
          reduced_motion: reducedMotion,
          animations_enabled: animationsEnabled,
          online_status_visibility: onlineVisibility,
          last_seen_visibility: lastSeenVisibility,
          read_receipts_enabled: readReceipts,
          story_default_audience: storyAudience,
        })
        .eq("user_id", profile.id);

      if (updateError) {
        console.error(
          "Preference update failed:",
          updateError,
        );

        setError("Your preferences could not be saved.");
        return;
      }

      setPreferencesMessage("Your preferences have been saved.");

      router.refresh();
    } catch (saveError) {
      console.error("Preference update failed:", saveError);
      setError("Your preferences could not be saved.");
    } finally {
      setSavingPreferences(false);
    }
  }


  // ========================================
  // 10. RENDER
  // ========================================

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">

      {/* Feedback */}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {profileMessage && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {profileMessage}
        </p>
      )}

      {preferencesMessage && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {preferencesMessage}
        </p>
      )}


      {/* ==================================
          PROFILE APPEARANCE
      ================================== */}

      <section className="app-surface overflow-hidden">

        <div className="relative h-36 bg-gradient-to-r from-primary/25 via-secondary to-accent sm:h-44">
          {bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={bannerUrl}
              alt="Profile banner"
              className="absolute inset-0 size-full object-cover"
            />
          )}

          <label className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-2 rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/60">
            {uploadingBanner ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              <Camera size={15} />
            )}

            {uploadingBanner ? "Uploading..." : "Change banner"}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBannerChange}
              disabled={uploadingBanner}
              className="sr-only"
            />
          </label>
        </div>


        <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
          <div className="-mt-10">
            <div className="relative flex size-24 items-center justify-center overflow-hidden rounded-3xl border-4 border-surface bg-secondary text-2xl font-bold text-secondary-foreground shadow-md">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="Profile picture"
                  className="size-full object-cover"
                />
              ) : (
                (displayName[0] ?? "E").toUpperCase()
              )}

              {uploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <LoaderCircle size={22} className="animate-spin" />
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate font-semibold">
              {displayName || "Your profile"}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {username ? `@${username}` : "Choose a username"}
            </p>
          </div>

          <label className="mb-1 flex cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground transition hover:opacity-80">
            {uploadingAvatar ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              <ImagePlus size={15} />
            )}

            Change picture

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              disabled={uploadingAvatar}
              className="sr-only"
            />
          </label>
        </div>
      </section>


      {/* ==================================
          PROFILE INFORMATION
      ================================== */}

      <section className="app-surface p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <UserRound size={19} />
          </div>

          <div>
            <h2 className="font-semibold">
              Profile information
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              How people see you on Elora
            </p>
          </div>
        </div>


        <form
          onSubmit={handleSaveProfile}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="profile-display-name"
              className="mb-2 block text-xs font-semibold text-muted-foreground"
            >
              Display name
            </label>

            <input
              id="profile-display-name"
              value={displayName}
              onChange={(event) =>
                setDisplayName(event.target.value)
              }
              maxLength={40}
              required
              className="h-11 w-full rounded-xl border border-input bg-surface-muted px-4 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
            />
          </div>


          <div>
            <label
              htmlFor="profile-username"
              className="mb-2 block text-xs font-semibold text-muted-foreground"
            >
              Username
            </label>

            <div className="flex h-11 items-center rounded-xl border border-input bg-surface-muted px-4 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
              <span className="mr-1 text-sm text-muted-foreground">
                @
              </span>

              <input
                id="profile-username"
                value={username}
                onChange={(event) =>
                  setUsername(event.target.value.toLowerCase())
                }
                maxLength={24}
                autoComplete="username"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </div>

            <p className="mt-2 text-[11px] text-muted-foreground">
              3–24 characters. Use lowercase letters, numbers and underscores.
            </p>
          </div>


          <div>
            <label
              htmlFor="profile-about"
              className="mb-2 block text-xs font-semibold text-muted-foreground"
            >
              About
            </label>

            <textarea
              id="profile-about"
              value={about}
              onChange={(event) => setAbout(event.target.value)}
              maxLength={160}
              rows={3}
              placeholder="Tell people a little about yourself..."
              className="w-full resize-y rounded-xl border border-input bg-surface-muted px-4 py-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
            />

            <p className="mt-2 text-right text-[11px] text-muted-foreground">
              {about.length}/160
            </p>
          </div>


          <button
            type="submit"
            disabled={savingProfile || uploadingAvatar || uploadingBanner}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {savingProfile ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}

            {savingProfile ? "Saving..." : "Save profile"}
          </button>
        </form>
      </section>


      {/* ==================================
          APPEARANCE
      ================================== */}

      <section className="app-surface p-5">
        <div className="mb-3">
          <h2 className="font-semibold">
            Appearance
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            Personalize how Elora looks and feels.
          </p>
        </div>


        <SettingRow
          title="Theme"
          description="Choose the color theme for your application."
        >
          <SettingSelect
            value={themeId}
            onChange={setThemeId}
            options={THEMES.map((theme) => ({
              value: theme.id,
              label: theme.name,
            }))}
          />
        </SettingRow>


        <SettingRow
          title="Animations"
          description="Enable interface animations and transitions."
        >
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {animationsEnabled ? "Enabled" : "Disabled"}
            </span>

            <input
              type="checkbox"
              checked={animationsEnabled}
              onChange={(event) =>
                setAnimationsEnabled(event.target.checked)
              }
              className="size-4 accent-primary"
            />
          </label>
        </SettingRow>


        <SettingRow
          title="Reduced motion"
          description="Reduce movement and animation effects."
        >
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {reducedMotion ? "Enabled" : "Disabled"}
            </span>

            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(event) =>
                setReducedMotion(event.target.checked)
              }
              className="size-4 accent-primary"
            />
          </label>
        </SettingRow>
      </section>


      {/* ==================================
          PRIVACY
      ================================== */}

      <section className="app-surface p-5">
        <div className="mb-3">
          <h2 className="font-semibold">
            Privacy
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            Control which people can see your activity.
          </p>
        </div>


        <SettingRow
          title="Online status"
          description="Who can see when you are online?"
        >
          <SettingSelect
            value={onlineVisibility}
            onChange={(value) =>
              setOnlineVisibility(value as VisibilityOption)
            }
            options={[
              { value: "everyone", label: "Everyone" },
              { value: "friends", label: "Friends" },
              { value: "nobody", label: "Nobody" },
            ]}
          />
        </SettingRow>


        <SettingRow
          title="Last seen"
          description="Who can see when you were last active?"
        >
          <SettingSelect
            value={lastSeenVisibility}
            onChange={(value) =>
              setLastSeenVisibility(value as VisibilityOption)
            }
            options={[
              { value: "everyone", label: "Everyone" },
              { value: "friends", label: "Friends" },
              { value: "nobody", label: "Nobody" },
            ]}
          />
        </SettingRow>


        <SettingRow
          title="Read receipts"
          description="Allow others to see when you have read their messages."
        >
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {readReceipts ? "Enabled" : "Disabled"}
            </span>

            <input
              type="checkbox"
              checked={readReceipts}
              onChange={(event) =>
                setReadReceipts(event.target.checked)
              }
              className="size-4 accent-primary"
            />
          </label>
        </SettingRow>


        <SettingRow
          title="Default story audience"
          description="Choose who can see your new updates by default."
        >
          <SettingSelect
            value={storyAudience}
            onChange={(value) =>
              setStoryAudience(value as StoryAudienceOption)
            }
            options={[
              { value: "friends", label: "Friends" },
              { value: "everyone", label: "Everyone" },
            ]}
          />
        </SettingRow>
      </section>


      {/* ==================================
          SAVE PREFERENCES
      ================================== */}

      <button
        type="button"
        onClick={handleSavePreferences}
        disabled={savingPreferences}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {savingPreferences ? (
          <LoaderCircle size={17} className="animate-spin" />
        ) : (
          <Check size={17} />
        )}

        {savingPreferences
          ? "Saving preferences..."
          : "Save preferences"}
      </button>

    </div>
  );
}