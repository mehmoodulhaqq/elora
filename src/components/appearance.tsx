"use client";

/* ==========================================
   ELORA — APPEARANCE COMPONENT
   File #15 — Rose Editorial redesign
   ========================================== */

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  Check,
  ImagePlus,
  Palette,
  RotateCcw,
  Sparkles,
  Upload,
  Wallpaper as WallpaperIcon,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import {
  APPEARANCE_LIMITS,
  DEFAULT_APPEARANCE_PREFERENCES,
  FALLBACK_THEME_ID,
  THEMES,
  WALLPAPER_CATEGORIES,
  type AppearancePreferences,
  type ThemeId,
  type Wallpaper,
  type WallpaperCategoryId,
} from "@/lib/appearance";

interface AppearanceProps {
  initialPreferences?: Partial<AppearancePreferences>;
  onPreferencesChange?: (preferences: AppearancePreferences) => void;
  wallpapers?: readonly Wallpaper[];
  wallpapersLoading?: boolean;
  wallpapersError?: string | null;
  selectedWallpaperId?: string | null;
  onWallpaperSelect?: (wallpaper: Wallpaper) => void;
  onRestoreWallpaper?: () => void;
  onCustomWallpaperUpload?: (file: File) => void | Promise<void>;
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Palette;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-primary/10 bg-primary/[0.08] text-primary">
        <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      </div>

      <div className="min-w-0 pt-0.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
          {description}
        </p>
      </div>
    </div>
  );
}

function PreferenceSwitch({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-5 rounded-2xl border border-border/80 bg-surface p-4 transition-colors hover:bg-surface-muted/40 sm:p-5">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-foreground">
          {title}
        </span>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
          {description}
        </span>
      </span>

      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <span className="h-[25px] w-[44px] rounded-full bg-muted-foreground/25 transition-colors peer-checked:bg-primary peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2" />
        <span className="pointer-events-none absolute left-[3px] top-[3px] size-[19px] rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-[19px]" />
      </span>
    </label>
  );
}

export default function Appearance({
  initialPreferences,
  onPreferencesChange,
  wallpapers = [],
  wallpapersLoading = false,
  wallpapersError = null,
  selectedWallpaperId = null,
  onWallpaperSelect,
  onRestoreWallpaper,
  onCustomWallpaperUpload,
}: AppearanceProps) {
  const [preferences, setPreferences] = useState<AppearancePreferences>({
    ...DEFAULT_APPEARANCE_PREFERENCES,
    ...initialPreferences,
  });

  const [activeCategory, setActiveCategory] = useState<
    WallpaperCategoryId | "all"
  >("all");

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeThemeId = preferences.globalThemeId ?? FALLBACK_THEME_ID;

  // Keep local preferences in sync when the parent loads a new saved record.
  useEffect(() => {
    if (!initialPreferences) return;

    setPreferences({
      ...DEFAULT_APPEARANCE_PREFERENCES,
      ...initialPreferences,
    });
  }, [initialPreferences]);

  // Apply theme and motion preferences immediately.
  useEffect(() => {
    const root = document.documentElement;

    root.dataset.theme = activeThemeId;

    const motionDisabled =
      preferences.reducedMotion || !preferences.animationsEnabled;

    root.dataset.reducedMotion = String(motionDisabled);

    if (motionDisabled) {
      root.style.setProperty("--transition-fast", "0ms");
      root.style.setProperty("--transition-normal", "0ms");
      root.style.setProperty("--transition-slow", "0ms");
    } else {
      root.style.removeProperty("--transition-fast");
      root.style.removeProperty("--transition-normal");
      root.style.removeProperty("--transition-slow");
    }

    return () => {
      delete root.dataset.reducedMotion;
    };
  }, [
    activeThemeId,
    preferences.reducedMotion,
    preferences.animationsEnabled,
  ]);

  function updatePreferences(
    updates: Partial<AppearancePreferences>,
  ) {
    setPreferences((current) => {
      const updated = { ...current, ...updates };
      onPreferencesChange?.(updated);
      return updated;
    });
  }

  const filteredWallpapers =
    activeCategory === "all"
      ? wallpapers
      : wallpapers.filter(
          (wallpaper) => wallpaper.categoryId === activeCategory,
        );

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploadError(null);

    const supportedFormats = APPEARANCE_LIMITS.supportedWallpaperFormats;

    if (
      !supportedFormats.includes(
        file.type as (typeof supportedFormats)[number],
      )
    ) {
      setUploadError("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    const maxSize =
      APPEARANCE_LIMITS.maxCustomWallpaperSizeMB * 1024 * 1024;

    if (file.size > maxSize) {
      setUploadError(
        `The image must be smaller than ${APPEARANCE_LIMITS.maxCustomWallpaperSizeMB} MB.`,
      );
      event.target.value = "";
      return;
    }

    if (!onCustomWallpaperUpload) {
      setUploadError(
        "Wallpaper storage is not connected yet. The upload has not been started.",
      );
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      await onCustomWallpaperUpload(file);
    } catch {
      setUploadError("The wallpaper could not be uploaded. Please try again.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-9">
      {/* Page introduction */}
      <div className="border-b border-border/75 pb-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-primary">
          Personalize Elora
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.045em] text-foreground sm:text-[28px]">
          Appearance
        </h1>
        <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
          Shape the look and feel of your space. Your theme changes apply
          immediately.
        </p>
      </div>

      {/* Global themes */}
      <section className="space-y-5">
        <SectionHeading
          icon={Palette}
          title="Application theme"
          description="Choose the color palette used throughout Elora."
        />

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Select a theme to preview it instantly.
          </p>
          <span className="shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-[10px] font-semibold text-muted-foreground">
            {THEMES.length} themes
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {THEMES.map((theme) => {
            const isSelected = activeThemeId === theme.id;

            return (
              <button
                key={theme.id}
                type="button"
                onClick={() =>
                  updatePreferences({ globalThemeId: theme.id as ThemeId })
                }
                aria-pressed={isSelected}
                className={[
                  "group rounded-2xl border p-3 text-left transition-all duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary/60 bg-primary/[0.035] shadow-sm shadow-primary/[0.06]"
                    : "border-border/80 bg-surface hover:border-primary/30 hover:shadow-sm",
                ].join(" ")}
              >
                <div
                  data-theme={theme.id}
                  className="overflow-hidden rounded-xl border border-border/70 p-3"
                  style={{ backgroundColor: "var(--background)" }}
                >
                  <div className="flex gap-2">
                    <div
                      className="h-[86px] w-[24%] rounded-lg"
                      style={{ backgroundColor: "var(--sidebar)" }}
                    />

                    <div
                      className="flex flex-1 flex-col gap-2 rounded-lg p-2.5"
                      style={{ backgroundColor: "var(--surface)" }}
                    >
                      <div className="h-2 w-2/3 rounded-full bg-[var(--foreground)] opacity-60" />
                      <div className="h-2 w-1/2 rounded-full bg-[var(--muted-foreground)] opacity-40" />
                      <div className="mt-1 flex justify-end">
                        <div className="h-5 w-[48%] rounded-md bg-[var(--primary)]" />
                      </div>
                      <div className="h-2 w-3/4 rounded-full bg-[var(--surface-muted)]" />
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    {[
                      "var(--primary)",
                      "var(--secondary)",
                      "var(--accent)",
                      "var(--muted)",
                    ].map((color, index) => (
                      <span
                        key={index}
                        className="size-4 rounded-full border border-black/5"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3 px-1 pb-1 pt-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-foreground">
                      {theme.name}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {theme.description}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check size={13} strokeWidth={2.4} />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Motion settings */}
      <section className="space-y-4 border-t border-border/75 pt-7">
        <SectionHeading
          icon={Sparkles}
          title="Motion and animation"
          description="Adjust movement and transitions across the interface."
        />

        <div className="grid gap-3 md:grid-cols-2">
          <PreferenceSwitch
            title="Enable animations"
            description="Allow interface transitions and subtle visual effects."
            checked={preferences.animationsEnabled}
            onChange={(checked) =>
              updatePreferences({ animationsEnabled: checked })
            }
          />

          <PreferenceSwitch
            title="Reduce motion"
            description="Minimize movement for a calmer browsing experience."
            checked={preferences.reducedMotion}
            onChange={(checked) =>
              updatePreferences({ reducedMotion: checked })
            }
          />
        </div>
      </section>

      {/* Wallpapers */}
      <section className="space-y-5 border-t border-border/75 pt-7">
        <SectionHeading
          icon={WallpaperIcon}
          title="Chat wallpapers"
          description="Choose a background for your conversations."
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            aria-pressed={activeCategory === "all"}
            className={[
              "rounded-full px-3.5 py-2 text-[11px] font-semibold transition-colors",
              activeCategory === "all"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            ].join(" ")}
          >
            All wallpapers
          </button>

          {WALLPAPER_CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.id)}
              aria-pressed={activeCategory === category.id}
              className={[
                "rounded-full px-3.5 py-2 text-[11px] font-semibold transition-colors",
                activeCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground",
              ].join(" ")}
            >
              {category.name}
              <span className="ml-1.5 opacity-70">
                {category.imageCount}
              </span>
            </button>
          ))}
        </div>

        {wallpapersLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="aspect-[4/3] animate-pulse rounded-2xl bg-surface-muted"
              />
            ))}
          </div>
        ) : wallpapersError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.04] p-4">
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0 text-destructive"
            />
            <div>
              <p className="text-[13px] font-semibold text-foreground">
                Wallpapers could not be loaded
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {wallpapersError}
              </p>
            </div>
          </div>
        ) : filteredWallpapers.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredWallpapers.map((wallpaper) => {
              const isSelected = selectedWallpaperId === wallpaper.id;

              return (
                <button
                  key={wallpaper.id}
                  type="button"
                  onClick={() => onWallpaperSelect?.(wallpaper)}
                  disabled={!onWallpaperSelect}
                  aria-label={`Select wallpaper: ${wallpaper.description}`}
                  aria-pressed={isSelected}
                  className={[
                    "group relative aspect-[4/3] overflow-hidden rounded-2xl border-2 text-left transition-all",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary shadow-md shadow-primary/10"
                      : "border-transparent hover:border-primary/40",
                    !onWallpaperSelect ? "cursor-default" : "",
                  ].join(" ")}
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-[1.04]"
                    style={{
                      backgroundImage: `url("${wallpaper.thumbnailUrl.replaceAll('"', "%22")}")`,
                    }}
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/5" />

                  {isSelected && (
                    <span className="absolute right-2.5 top-2.5 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
                      <Check size={14} strokeWidth={2.5} />
                    </span>
                  )}

                  <span className="absolute inset-x-0 bottom-0 truncate px-3 pb-3 pt-6 text-left text-[11px] font-semibold text-white">
                    {wallpaper.description}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <ImagePlus size={22} strokeWidth={1.7} />
            </div>
            <h3 className="mt-4 text-[13px] font-semibold text-foreground">
              No wallpapers available
            </h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
              The wallpaper collection will appear here when wallpaper data is
              available.
            </p>
          </div>
        )}

        {filteredWallpapers.length > 0 && (
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Wallpaper photographs are provided by Unsplash. Attribution should
            be shown when the selected wallpaper is used.
          </p>
        )}

        {/* Custom upload */}
        <div className="rounded-2xl border border-border/80 bg-surface p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                <Upload size={18} strokeWidth={1.8} />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-foreground">
                  Upload your own wallpaper
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  JPG, PNG or WebP · Up to{" "}
                  {APPEARANCE_LIMITS.maxCustomWallpaperSizeMB} MB
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || !onCustomWallpaperUpload}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {uploading ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <Upload size={15} />
              )}
              {uploading ? "Uploading..." : "Choose image"}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={APPEARANCE_LIMITS.supportedWallpaperFormats.join(",")}
            onChange={handleFileChange}
            className="hidden"
          />

          {!onCustomWallpaperUpload && (
            <p className="mt-3 text-[10px] text-muted-foreground">
              Uploading is unavailable until the wallpaper storage callback is
              connected.
            </p>
          )}

          {uploadError && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-destructive/[0.06] px-3 py-2 text-xs text-destructive"
            >
              {uploadError}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onRestoreWallpaper}
          disabled={!onRestoreWallpaper}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={14} />
          Restore default wallpaper
        </button>
      </section>
    </div>
  );
}