
"use client";

/* ==========================================
   ELORA — APPEARANCE COMPONENT
   File #15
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


// ==========================================
// 1. COMPONENT PROPS
// ==========================================

interface AppearanceProps {
  initialPreferences?: Partial<AppearancePreferences>;

  onPreferencesChange?: (
    preferences: AppearancePreferences,
  ) => void;

  wallpapers?: readonly Wallpaper[];

  wallpapersLoading?: boolean;

  wallpapersError?: string | null;

  selectedWallpaperId?: string | null;

  onWallpaperSelect?: (
    wallpaper: Wallpaper,
  ) => void;

  onRestoreWallpaper?: () => void;

  onCustomWallpaperUpload?: (
    file: File,
  ) => void | Promise<void>;
}


// ==========================================
// 2. MAIN COMPONENT
// ==========================================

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

  // ----------------------------------------
  // Preferences
  // ----------------------------------------

  const [preferences, setPreferences] =
    useState<AppearancePreferences>({
      ...DEFAULT_APPEARANCE_PREFERENCES,
      ...initialPreferences,
    });

  const selectedThemeId = preferences.globalThemeId;

  const activeThemeId =
    selectedThemeId ?? FALLBACK_THEME_ID;


  // ----------------------------------------
  // Wallpaper gallery state
  // ----------------------------------------

  const [activeCategory, setActiveCategory] =
    useState<WallpaperCategoryId | "all">("all");

  const [uploadError, setUploadError] =
    useState<string | null>(null);

  const [uploading, setUploading] =
    useState(false);

  const fileInputRef =
    useRef<HTMLInputElement | null>(null);


  // ========================================
  // 3. APPLY GLOBAL THEME
  // ========================================

  useEffect(() => {
    const root = document.documentElement;

    root.dataset.theme = activeThemeId;

    const reduceMotion =
      preferences.reducedMotion ||
      !preferences.animationsEnabled;

    root.dataset.reducedMotion = String(reduceMotion);

    if (reduceMotion) {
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


  // ========================================
  // 4. UPDATE PREFERENCES
  // ========================================

  function updatePreferences(
    updates: Partial<AppearancePreferences>,
  ) {
    setPreferences((current) => {
      const updated = {
        ...current,
        ...updates,
      };

      onPreferencesChange?.(updated);

      return updated;
    });
  }


  function selectTheme(themeId: ThemeId) {
    updatePreferences({
      globalThemeId: themeId,
    });
  }


  // ========================================
  // 5. FILTER WALLPAPERS
  // ========================================

  const filteredWallpapers =
    activeCategory === "all"
      ? wallpapers
      : wallpapers.filter(
          (wallpaper) =>
            wallpaper.categoryId === activeCategory,
        );


  // ========================================
  // 6. CUSTOM WALLPAPER UPLOAD
  // ========================================

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setUploadError(null);

    const supportedFormats =
      APPEARANCE_LIMITS.supportedWallpaperFormats;

    if (!supportedFormats.includes(
      file.type as (typeof supportedFormats)[number],
    )) {
      setUploadError(
        "Please select a JPG, PNG or WebP image.",
      );

      event.target.value = "";
      return;
    }

    const maxSize =
      APPEARANCE_LIMITS.maxCustomWallpaperSizeMB *
      1024 *
      1024;

    if (file.size > maxSize) {
      setUploadError(
        `The image must be smaller than ${APPEARANCE_LIMITS.maxCustomWallpaperSizeMB} MB.`,
      );

      event.target.value = "";
      return;
    }

    if (!onCustomWallpaperUpload) {
      setUploadError(
        "Custom wallpaper uploads will be available when storage integration is connected.",
      );

      event.target.value = "";
      return;
    }

    try {
      setUploading(true);

      await onCustomWallpaperUpload(file);
    } catch {
      setUploadError(
        "The wallpaper could not be uploaded. Please try again.",
      );
    } finally {
      setUploading(false);

      event.target.value = "";
    }
  }


  // ========================================
  // 7. RENDER COMPONENT
  // ========================================

  return (
    <div className="w-full space-y-10">

      {/* ==================================
          GLOBAL APPEARANCE
      ================================== */}

      <section className="space-y-5">

        <div className="flex items-center gap-3">

          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Palette size={21} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Appearance
            </h2>

            <p className="text-sm text-muted-foreground">
              Customize how Elora looks and feels.
            </p>
          </div>

        </div>


        {/* ==================================
            GLOBAL THEMES
        ================================== */}

        <div className="space-y-4">

          <div className="flex items-center justify-between gap-3">

            <div>
              <h3 className="font-semibold text-foreground">
                Application themes
              </h3>

              <p className="text-sm text-muted-foreground">
                Choose a theme for your entire application.
              </p>
            </div>

            <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
              {THEMES.length} of 12 available
            </span>

          </div>


          {/* Theme cards */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

            {THEMES.map((theme) => {

              const isSelected =
                selectedThemeId === theme.id;

              return (

                <button
                  key={theme.id}
                  type="button"
                  onClick={() => selectTheme(theme.id)}
                  aria-pressed={isSelected}
                  className={[
                    "group relative overflow-hidden rounded-xl border p-3 text-left transition-all",
                    "hover:border-primary/60 hover:shadow-md",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border bg-surface",
                  ].join(" ")}
                >

                  {/* Theme visual preview */}

                  <div
                    data-theme={theme.id}
                    className="mb-3 overflow-hidden rounded-lg border border-border p-3"
                    style={{
                      backgroundColor: "var(--background)",
                    }}
                  >

                    <div className="flex gap-2">

                      <div
                        className="h-20 w-1/4 rounded-md"
                        style={{
                          backgroundColor: "var(--sidebar)",
                        }}
                      />

                      <div
                        className="flex flex-1 flex-col gap-2 rounded-md p-2"
                        style={{
                          backgroundColor: "var(--surface)",
                        }}
                      >

                        <div
                          className="h-2 w-2/3 rounded-full"
                          style={{
                            backgroundColor: "var(--foreground)",
                            opacity: 0.7,
                          }}
                        />

                        <div
                          className="h-2 w-1/2 rounded-full"
                          style={{
                            backgroundColor: "var(--muted-foreground)",
                            opacity: 0.5,
                          }}
                        />

                        <div className="flex justify-end">
                          <div
                            className="h-5 w-1/2 rounded-lg"
                            style={{
                              backgroundColor: "var(--primary)",
                            }}
                          />
                        </div>

                        <div
                          className="h-2 w-2/3 rounded-full"
                          style={{
                            backgroundColor: "var(--surface-muted)",
                          }}
                        />

                      </div>

                    </div>


                    {/* Theme color indicators */}

                    <div className="mt-3 flex gap-2">

                      {[
                        "var(--primary)",
                        "var(--secondary)",
                        "var(--accent)",
                        "var(--muted)",
                      ].map((color, index) => (

                        <span
                          key={index}
                          className="size-4 rounded-full border border-border"
                          style={{
                            backgroundColor: color,
                          }}
                        />

                      ))}

                    </div>

                  </div>


                  {/* Theme information */}

                  <div className="flex items-start justify-between gap-2">

                    <div className="space-y-1">

                      <h4 className="font-semibold text-foreground">
                        {theme.name}
                      </h4>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {theme.description}
                      </p>

                    </div>


                    {isSelected && (

                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check size={14} />
                      </span>

                    )}

                  </div>

                </button>

              );
            })}

          </div>


          <p className="text-xs text-muted-foreground">
            Six additional themes will be designed during
            the visual-design phase. Your theme selection
            will be connected to account synchronization
            when Supabase integration is implemented.
          </p>

        </div>

      </section>


      {/* ==================================
          MOTION PREFERENCES
      ================================== */}

      <section className="space-y-4 border-t border-border pt-7">

        <div className="flex items-center gap-3">

          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Sparkles size={19} />
          </div>

          <div>
            <h3 className="font-semibold text-foreground">
              Motion and animations
            </h3>

            <p className="text-sm text-muted-foreground">
              Control visual effects throughout Elora.
            </p>
          </div>

        </div>


        {/* Animations toggle */}

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">

          <div className="space-y-1">

            <span className="font-medium text-foreground">
              Enable animations
            </span>

            <p className="text-xs text-muted-foreground">
              Allow interface transitions and visual effects.
            </p>

          </div>

          <input
            type="checkbox"
            checked={preferences.animationsEnabled}
            onChange={(event) =>
              updatePreferences({
                animationsEnabled: event.target.checked,
              })
            }
            className="size-5 accent-[var(--primary)]"
          />

        </label>


        {/* Reduced motion toggle */}

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">

          <div className="space-y-1">

            <span className="font-medium text-foreground">
              Reduce motion
            </span>

            <p className="text-xs text-muted-foreground">
              Minimize movement and animated transitions.
            </p>

          </div>

          <input
            type="checkbox"
            checked={preferences.reducedMotion}
            onChange={(event) =>
              updatePreferences({
                reducedMotion: event.target.checked,
              })
            }
            className="size-5 accent-[var(--primary)]"
          />

        </label>

      </section>


      {/* ==================================
          CHAT WALLPAPERS
      ================================== */}

      <section className="space-y-5 border-t border-border pt-7">

        <div className="flex items-center gap-3">

          <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <WallpaperIcon size={19} />
          </div>

          <div>
            <h3 className="font-semibold text-foreground">
              Chat wallpapers
            </h3>

            <p className="text-sm text-muted-foreground">
              Customize the background of a conversation.
            </p>
          </div>

        </div>


        {/* Wallpaper category filters */}

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            aria-pressed={activeCategory === "all"}
            className={[
              "rounded-full px-4 py-2 text-sm font-medium transition-colors",
              activeCategory === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-surface-muted text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            All
          </button>


          {WALLPAPER_CATEGORIES.map((category) => (

            <button
              key={category.id}
              type="button"
              onClick={() =>
                setActiveCategory(category.id)
              }
              aria-pressed={activeCategory === category.id}
              className={[
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                activeCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-muted text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {category.name}
              <span className="ml-2 opacity-70">
                {category.imageCount}
              </span>
            </button>

          ))}

        </div>


        {/* Wallpaper gallery */}

        {wallpapersLoading ? (

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">

            {Array.from({ length: 6 }).map((_, index) => (

              <div
                key={index}
                className="aspect-[4/3] animate-pulse rounded-xl bg-surface-muted"
              />

            ))}

          </div>

        ) : wallpapersError ? (

          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">

            <p className="font-medium text-foreground">
              Unable to load wallpapers
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              {wallpapersError}
            </p>

          </div>

        ) : filteredWallpapers.length > 0 ? (

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">

            {filteredWallpapers.map((wallpaper) => {

              const isSelected =
                selectedWallpaperId === wallpaper.id;

              return (

                <button
                  key={wallpaper.id}
                  type="button"
                  onClick={() =>
                    onWallpaperSelect?.(wallpaper)
                  }
                  aria-label={`Select wallpaper: ${wallpaper.description}`}
                  aria-pressed={isSelected}
                  className={[
                    "group relative aspect-[4/3] overflow-hidden rounded-xl border-2 transition-all",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary ring-2 ring-primary/20"
                      : "border-transparent hover:border-primary/50",
                  ].join(" ")}
                >

                  <div
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-300 group-hover:scale-105"
                    style={{
                      backgroundImage: `url("${wallpaper.thumbnailUrl.replaceAll('"', "%22")}")`,
                    }}
                  />


                  {isSelected && (

                    <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md">
                      <Check size={15} />
                    </span>

                  )}

                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/50 px-2 py-2 text-left text-xs text-white">
                    {wallpaper.description}
                  </span>

                </button>

              );
            })}

          </div>

        ) : (

          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface p-8 text-center">

            <ImagePlus
              size={32}
              className="mb-3 text-muted-foreground"
            />

            <h4 className="font-semibold text-foreground">
              Wallpaper gallery
            </h4>

            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Our curated collection of 30 wallpapers
              will appear here when the wallpaper API
              is connected.
            </p>

          </div>

        )}


        {/* Wallpaper attribution */}

        {filteredWallpapers.length > 0 && (

          <p className="text-xs text-muted-foreground">
            Wallpaper photographs are provided by Unsplash.
            Photographer attribution will be displayed
            with the selected wallpaper.
          </p>

        )}


        {/* Custom wallpaper upload */}

        <div className="rounded-xl border border-border bg-surface p-4">

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-center gap-3">

              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Upload size={18} />
              </div>

              <div>
                <h4 className="font-medium text-foreground">
                  Your own wallpaper
                </h4>

                <p className="text-xs text-muted-foreground">
                  JPG, PNG or WebP · Maximum{" "}
                  {APPEARANCE_LIMITS.maxCustomWallpaperSizeMB} MB
                </p>
              </div>

            </div>


            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={
                uploading || !onCustomWallpaperUpload
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >

              <Upload size={16} />

              {uploading ? "Uploading..." : "Upload image"}

            </button>

          </div>


          <input
            ref={fileInputRef}
            type="file"
            accept={APPEARANCE_LIMITS.supportedWallpaperFormats.join(",")}
            onChange={handleFileChange}
            className="hidden"
          />


          {uploadError && (

            <p
              role="alert"
              className="mt-3 text-sm text-destructive"
            >
              {uploadError}
            </p>

          )}

        </div>


        {/* Restore default wallpaper */}

        <button
          type="button"
          onClick={onRestoreWallpaper}
          disabled={!onRestoreWallpaper}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >

          <RotateCcw size={15} />

          Restore default wallpaper

        </button>

      </section>

    </div>
  );
}
