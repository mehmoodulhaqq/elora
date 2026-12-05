
/* ==========================================
   ELORA — APPEARANCE SYSTEM
   File #14
   ========================================== */

/*
  This file contains shared appearance configuration,
  types, metadata and helper functions.

  Actual color values are maintained in globals.css.
  This file does not duplicate the CSS design tokens.
*/


// ==========================================
// 1. THEME TYPES
// ==========================================

export type ThemeId =
  | "default"
  | "midnight"
  | "forest"
  | "rose"
  | "sunset"
  | "lavender"
  | (string & {});

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  mode: "light" | "dark";
}


// ==========================================
// 2. GLOBAL THEME CONFIGURATION
// ==========================================

/*
  Six theme directions are currently established.

  Six additional themes will be designed later.
  The total selectable theme count must eventually be 12.

  Do not select the initial launch theme yet.
*/

export const TOTAL_THEME_COUNT = 12;

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "default",
    name: "Default",
    description: "A balanced light interface with soft neutral surfaces.",
    mode: "light",
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Dark navy surfaces with violet accents.",
    mode: "dark",
  },
  {
    id: "forest",
    name: "Forest",
    description: "A calm interface with muted green surfaces and accents.",
    mode: "light",
  },
  {
    id: "rose",
    name: "Rose",
    description: "Soft rose and pink surfaces with deeper rose accents.",
    mode: "light",
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Warm peach and orange surfaces and accents.",
    mode: "light",
  },
  {
    id: "lavender",
    name: "Lavender",
    description: "Pale lavender surfaces with violet accents.",
    mode: "light",
  },
] as const;


/*
  Technical fallback only.

  This does NOT determine Elora's eventual launch theme.
*/

export const FALLBACK_THEME_ID: ThemeId = "default";


// ==========================================
// 3. THEME HELPERS
// ==========================================

export function getThemeDefinition(
  themeId: ThemeId,
): ThemeDefinition | undefined {
  return THEMES.find((theme) => theme.id === themeId);
}


export function isKnownThemeId(
  themeId: string,
): themeId is ThemeId {
  return THEMES.some((theme) => theme.id === themeId);
}


export function getThemeOrFallback(
  themeId: string | null | undefined,
): ThemeId {
  if (themeId && isKnownThemeId(themeId)) {
    return themeId;
  }

  return FALLBACK_THEME_ID;
}


// ==========================================
// 4. WALLPAPER CATEGORY TYPES
// ==========================================

export type WallpaperCategoryId =
  | "nature"
  | "textures"
  | "minimal"
  | "abstract"
  | "architecture"
  | "space";


export interface WallpaperCategory {
  id: WallpaperCategoryId;
  name: string;
  description: string;
  imageCount: number;
}


// ==========================================
// 5. WALLPAPER GALLERY CONFIGURATION
// ==========================================

/*
  The gallery contains exactly 30 curated photographs.

  Actual Unsplash photo IDs and metadata will be added
  when we implement the wallpaper API and gallery.

  Do not use generated placeholders or duplicate images
  to fill the collection.
*/

export const TOTAL_WALLPAPER_COUNT = 30;


export const WALLPAPER_CATEGORIES: readonly WallpaperCategory[] = [
  {
    id: "nature",
    name: "Nature & Landscapes",
    description: "Natural scenery, forests, mountains and landscapes.",
    imageCount: 6,
  },
  {
    id: "textures",
    name: "Textures",
    description: "Interesting surfaces, materials and photographic details.",
    imageCount: 5,
  },
  {
    id: "minimal",
    name: "Minimal & Aesthetic",
    description: "Clean compositions and understated visual styles.",
    imageCount: 5,
  },
  {
    id: "abstract",
    name: "Abstract & Artistic",
    description: "Creative compositions, colors and artistic photography.",
    imageCount: 5,
  },
  {
    id: "architecture",
    name: "Architecture & Urban",
    description: "Buildings, city environments and architectural details.",
    imageCount: 4,
  },
  {
    id: "space",
    name: "Space & Dreamy",
    description: "Cosmic scenes, dreamy imagery and atmospheric photography.",
    imageCount: 5,
  },
] as const;


export function getWallpaperCategory(
  categoryId: WallpaperCategoryId,
): WallpaperCategory | undefined {
  return WALLPAPER_CATEGORIES.find(
    (category) => category.id === categoryId,
  );
}


// ==========================================
// 6. WALLPAPER TYPES
// ==========================================

export interface Wallpaper {
  id: string;
  categoryId: WallpaperCategoryId;

  description: string;

  imageUrl: string;
  thumbnailUrl: string;

  photographerName: string;
  photographerUrl: string;

  unsplashPhotoUrl: string;
}


// ==========================================
// 7. GLOBAL APPEARANCE PREFERENCES
// ==========================================

export interface AppearancePreferences {
  /*
    Null means the user has not selected a theme yet.
    The eventual launch/default theme remains undecided.
  */
  globalThemeId: ThemeId | null;

  reducedMotion: boolean;

  animationsEnabled: boolean;
}


export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
  globalThemeId: null,
  reducedMotion: false,
  animationsEnabled: true,
};


// ==========================================
// 8. PER-CONVERSATION APPEARANCE
// ==========================================

/*
  These settings are separate from the global theme.

  They belong to an individual user's view of a
  particular conversation.
*/

export interface ConversationAppearance {
  wallpaperId: string | null;

  customBackgroundColor: string | null;

  customOutgoingBubbleColor: string | null;

  customIncomingBubbleColor: string | null;
}


export const DEFAULT_CONVERSATION_APPEARANCE: ConversationAppearance = {
  wallpaperId: null,

  customBackgroundColor: null,

  customOutgoingBubbleColor: null,

  customIncomingBubbleColor: null,
};


// ==========================================
// 9. APPEARANCE PREFERENCE HELPERS
// ==========================================

export function normalizeAppearancePreferences(
  preferences?: Partial<AppearancePreferences> | null,
): AppearancePreferences {
  return {
    globalThemeId: preferences?.globalThemeId ?? null,

    reducedMotion: preferences?.reducedMotion ?? false,

    animationsEnabled: preferences?.animationsEnabled ?? true,
  };
}


export function normalizeConversationAppearance(
  appearance?: Partial<ConversationAppearance> | null,
): ConversationAppearance {
  return {
    wallpaperId: appearance?.wallpaperId ?? null,

    customBackgroundColor:
      appearance?.customBackgroundColor ?? null,

    customOutgoingBubbleColor:
      appearance?.customOutgoingBubbleColor ?? null,

    customIncomingBubbleColor:
      appearance?.customIncomingBubbleColor ?? null,
  };
}


// ==========================================
// 10. APPEARANCE CONSTANTS
// ==========================================

export const APPEARANCE_LIMITS = {
  totalThemes: TOTAL_THEME_COUNT,

  totalWallpapers: TOTAL_WALLPAPER_COUNT,

  maxCustomWallpaperSizeMB: 10,

  supportedWallpaperFormats: [
    "image/jpeg",
    "image/png",
    "image/webp",
  ],
} as const;

