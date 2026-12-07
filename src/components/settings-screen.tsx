
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  Check,
  ChevronDown,
  LoaderCircle,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { THEMES } from "@/lib/appearance";
import { createClient } from "@/lib/supabase/client";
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

type VisibilityOption = "everyone" | "friends" | "nobody";
type StoryAudienceOption = "everyone" | "friends";

interface SettingsScreenProps {
  userId: string;
  preferences: SettingsPreferences;
}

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
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="w-full shrink-0 sm:w-52">{children}</div>
    </div>
  );
}

function SettingSelect({
  value,
  onChange,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-10 w-full appearance-none rounded-xl border border-input bg-surface-muted px-3 pr-10 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <ChevronDown
        size={16}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

function SettingToggle({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">
        {checked ? "Enabled" : "Disabled"}
      </span>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
      />
    </label>
  );
}

export default function SettingsScreen({
  userId,
  preferences,
}: SettingsScreenProps) {
  const router = useRouter();

  const [themeId, setThemeId] = useState(
    preferences.theme_id ?? "default",
  );
  const [animationsEnabled, setAnimationsEnabled] = useState(
    preferences.animations_enabled,
  );
  const [reducedMotion, setReducedMotion] = useState(
    preferences.reduced_motion,
  );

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

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSave() {
    if (saving) return;

    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();

      const { data, error: updateError } = await supabase
        .from("user_preferences")
        .update({
          theme_id: themeId,
          animations_enabled: animationsEnabled,
          reduced_motion: reducedMotion,
          online_status_visibility: onlineVisibility,
          last_seen_visibility: lastSeenVisibility,
          read_receipts_enabled: readReceipts,
          story_default_audience: storyAudience,
        })
        .eq("user_id", userId)
        .select("user_id")
        .maybeSingle();

      if (updateError || !data) {
        console.error("Settings update failed:", updateError);
        setError(
          "Your settings could not be saved. Please try again.",
        );
        return;
      }

      setMessage("Your settings have been saved.");
      router.refresh();
    } catch (saveError) {
      console.error("Settings update failed:", saveError);
      setError("Your settings could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const visibilityOptions = [
    { value: "everyone", label: "Everyone" },
    { value: "friends", label: "Friends" },
    { value: "nobody", label: "Nobody" },
  ] as const;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {message}
        </p>
      )}

      <section className="app-surface p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Palette size={19} />
          </div>
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Personalize how Elora looks and feels.
            </p>
          </div>
        </div>

        <SettingRow
          title="Color theme"
          description="Choose the color theme used throughout Elora."
        >
          <SettingSelect
            value={themeId}
            onChange={setThemeId}
            options={THEMES.map((theme) => ({
              value: theme.id,
              label: theme.name,
            }))}
            disabled={saving}
          />
        </SettingRow>

        <SettingRow
          title="Animations"
          description="Enable interface animations and transitions."
        >
          <SettingToggle
            label="Animations"
            checked={animationsEnabled}
            onChange={setAnimationsEnabled}
            disabled={saving}
          />
        </SettingRow>

        <SettingRow
          title="Reduced motion"
          description="Reduce movement and animation effects."
        >
          <SettingToggle
            label="Reduced motion"
            checked={reducedMotion}
            onChange={setReducedMotion}
            disabled={saving}
          />
        </SettingRow>
      </section>

      <section className="app-surface p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <ShieldCheck size={19} />
          </div>
          <div>
            <h2 className="font-semibold">Privacy</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Control which people can see your activity.
            </p>
          </div>
        </div>

        <SettingRow
          title="Online status"
          description="Choose who can see when you are online."
        >
          <SettingSelect
            value={onlineVisibility}
            onChange={(value) =>
              setOnlineVisibility(value as VisibilityOption)
            }
            options={visibilityOptions}
            disabled={saving}
          />
        </SettingRow>

        <SettingRow
          title="Last seen"
          description="Choose who can see when you were last active."
        >
          <SettingSelect
            value={lastSeenVisibility}
            onChange={(value) =>
              setLastSeenVisibility(value as VisibilityOption)
            }
            options={visibilityOptions}
            disabled={saving}
          />
        </SettingRow>

        <SettingRow
          title="Read receipts"
          description="Allow others to see when you have read their messages."
        >
          <SettingToggle
            label="Read receipts"
            checked={readReceipts}
            onChange={setReadReceipts}
            disabled={saving}
          />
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
            disabled={saving}
          />
        </SettingRow>
      </section>

      <section className="app-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Sparkles size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold">Your preferences</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Save your appearance and privacy changes.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <LoaderCircle size={17} className="animate-spin" />
          ) : (
            <Check size={17} />
          )}
          {saving ? "Saving..." : "Save settings"}
        </button>
      </section>
    </div>
  );
}
