
/* ==========================================
   ELORA — UNSPLASH API INTEGRATION
   File #43
   ========================================== */

import {
  WALLPAPER_CATEGORIES,
  type Wallpaper,
  type WallpaperCategoryId,
} from "@/lib/appearance";


// ==========================================
// 1. TYPES
// ==========================================

interface UnsplashPhoto {
  id: string;

  alt_description: string | null;
  description: string | null;

  urls: {
    small: string;
    regular: string;
  };

  links: {
    html: string;
    download_location: string;
  };

  user: {
    name: string;
    links: {
      html: string;
    };
  };
}

interface UnsplashSearchResponse {
  total: number;
  total_pages: number;
  results: UnsplashPhoto[];
}

export type WallpaperRecord = Wallpaper & {
  downloadLocation: string;
};

export class UnsplashApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 500) {
    super(message);

    this.name = "UnsplashApiError";
    this.status = status;
  }
}


// ==========================================
// 2. CONFIGURATION
// ==========================================

const UNSPLASH_API_BASE =
  "https://api.unsplash.com";

const UNSPLASH_UTM_SOURCE = "Elora";
const UNSPLASH_UTM_MEDIUM = "referral";

const CATEGORY_SEARCH_TERMS: Record<
  WallpaperCategoryId,
  string
> = {
  nature: "nature landscapes mountains forest",
  textures: "photography textures materials surfaces",
  minimal: "minimal aesthetic photography",
  abstract: "abstract artistic photography",
  architecture: "architecture urban city photography",
  space: "space stars cosmic dreamy photography",
};

const CATEGORY_COUNTS: Record<
  WallpaperCategoryId,
  number
> = {
  nature: 6,
  textures: 5,
  minimal: 5,
  abstract: 5,
  architecture: 4,
  space: 5,
};


// ==========================================
// 3. ACCESS KEY
// ==========================================

function getUnsplashAccessKey(): string {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;

  if (!accessKey?.trim()) {
    throw new UnsplashApiError(
      "The wallpaper service is not configured.",
      503,
    );
  }

  return accessKey.trim();
}


// ==========================================
// 4. URL HELPERS
// ==========================================

function addAttributionParameters(
  value: string,
): string {
  const url = new URL(value);

  url.searchParams.set(
    "utm_source",
    UNSPLASH_UTM_SOURCE,
  );

  url.searchParams.set(
    "utm_medium",
    UNSPLASH_UTM_MEDIUM,
  );

  return url.toString();
}


// ==========================================
// 5. CATEGORY VALIDATION
// ==========================================

export function isWallpaperCategoryId(
  value: string,
): value is WallpaperCategoryId {
  return WALLPAPER_CATEGORIES.some(
    (category) => category.id === value,
  );
}


function getCategoryCount(
  categoryId: WallpaperCategoryId,
): number {
  return CATEGORY_COUNTS[categoryId];
}


// ==========================================
// 6. UNSPLASH API REQUEST
// ==========================================

async function searchUnsplashPhotos(
  categoryId: WallpaperCategoryId,
): Promise<UnsplashPhoto[]> {
  const accessKey = getUnsplashAccessKey();

  const perPage = getCategoryCount(categoryId);

  const url = new URL(
    `${UNSPLASH_API_BASE}/search/photos`,
  );

  url.searchParams.set(
    "query",
    CATEGORY_SEARCH_TERMS[categoryId],
  );

  url.searchParams.set(
    "orientation",
    "landscape",
  );

  url.searchParams.set(
    "per_page",
    String(perPage),
  );

  url.searchParams.set(
    "page",
    "1",
  );

  url.searchParams.set(
    "content_filter",
    "high",
  );

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Client-ID ${accessKey}`,
      "Accept-Version": "v1",
    },
    next: {
      revalidate: 3600,
    },
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new UnsplashApiError(
        "The wallpaper service could not authorize this request.",
        502,
      );
    }

    if (response.status === 429) {
      throw new UnsplashApiError(
        "The wallpaper service is temporarily rate limited. Please try again later.",
        503,
      );
    }

    throw new UnsplashApiError(
      "The wallpaper service could not retrieve images.",
      502,
    );
  }

  const result =
    (await response.json()) as UnsplashSearchResponse;

  if (!Array.isArray(result.results)) {
    throw new UnsplashApiError(
      "The wallpaper service returned an invalid response.",
      502,
    );
  }

  return result.results;
}


// ==========================================
// 7. MAP UNSPLASH PHOTO
// ==========================================

function mapUnsplashPhoto(
  photo: UnsplashPhoto,
  categoryId: WallpaperCategoryId,
): WallpaperRecord {
  if (
    !photo.id ||
    !photo.urls?.small ||
    !photo.urls?.regular ||
    !photo.links?.html ||
    !photo.links?.download_location ||
    !photo.user?.name ||
    !photo.user?.links?.html
  ) {
    throw new UnsplashApiError(
      "The wallpaper service returned incomplete image information.",
      502,
    );
  }

  const description =
    photo.alt_description?.trim() ||
    photo.description?.trim() ||
    "Wallpaper photograph";

  return {
    id: photo.id,
    categoryId,

    description,

    imageUrl: photo.urls.regular,
    thumbnailUrl: photo.urls.small,

    photographerName: photo.user.name,

    photographerUrl: addAttributionParameters(
      photo.user.links.html,
    ),

    unsplashPhotoUrl: addAttributionParameters(
      photo.links.html,
    ),

    downloadLocation: photo.links.download_location,
  };
}


// ==========================================
// 8. FETCH ONE CATEGORY
// ==========================================

export async function getWallpapersByCategory(
  categoryId: WallpaperCategoryId,
): Promise<WallpaperRecord[]> {
  const photos = await searchUnsplashPhotos(categoryId);

  const requiredCount = getCategoryCount(categoryId);

  const uniquePhotos = [
    ...new Map(
      photos.map((photo) => [photo.id, photo]),
    ).values(),
  ];

  if (uniquePhotos.length < requiredCount) {
    throw new UnsplashApiError(
      `The ${categoryId} wallpaper category does not have enough distinct images yet.`,
      502,
    );
  }

  return uniquePhotos
    .slice(0, requiredCount)
    .map((photo) =>
      mapUnsplashPhoto(photo, categoryId),
    );
}


// ==========================================
// 9. FETCH COMPLETE GALLERY
// ==========================================

export async function getWallpaperGallery(): Promise<
  WallpaperRecord[]
> {
  const categoryResults = await Promise.all(
    WALLPAPER_CATEGORIES.map((category) =>
      getWallpapersByCategory(category.id),
    ),
  );

  const wallpapers = categoryResults.flat();

  const uniqueWallpapers = [
    ...new Map(
      wallpapers.map((wallpaper) => [
        wallpaper.id,
        wallpaper,
      ]),
    ).values(),
  ];

  if (uniqueWallpapers.length !== 30) {
    throw new UnsplashApiError(
      "The wallpaper gallery could not provide 30 distinct images.",
      502,
    );
  }

  return uniqueWallpapers;
}


// ==========================================
// 10. DOWNLOAD TRACKING
// ==========================================

export async function trackUnsplashDownload(
  downloadLocation: string,
): Promise<void> {
  const accessKey = getUnsplashAccessKey();

  let url: URL;

  try {
    url = new URL(downloadLocation);
  } catch {
    throw new UnsplashApiError(
      "The wallpaper download reference is invalid.",
      400,
    );
  }

  if (
    url.protocol !== "https:" ||
    url.hostname !== "api.unsplash.com" ||
    !url.pathname.startsWith("/photos/")
  ) {
    throw new UnsplashApiError(
      "The wallpaper download reference is not permitted.",
      400,
    );
  }

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Client-ID ${accessKey}`,
      "Accept-Version": "v1",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new UnsplashApiError(
      "The wallpaper usage event could not be registered.",
      502,
    );
  }
}
