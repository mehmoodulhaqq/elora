
/* ==========================================
   ELORA — WALLPAPER API ROUTE
   File #44
   ========================================== */

import { NextRequest, NextResponse } from "next/server";

import {
  getWallpaperGallery,
  getWallpapersByCategory,
  isWallpaperCategoryId,
  UnsplashApiError,
} from "@/lib/unsplash";

import { getSafeErrorMessage } from "@/lib/validation-errors";


// ==========================================
// 1. RESPONSE HELPERS
// ==========================================

function jsonResponse(
  body: unknown,
  status = 200,
): NextResponse {
  return NextResponse.json(
    body,
    {
      status,
      headers: {
        "Cache-Control":
          status === 200
            ? "public, max-age=300, stale-while-revalidate=3600"
            : "no-store",
      },
    },
  );
}


// ==========================================
// 2. GET WALLPAPERS
// ==========================================

export async function GET(
  request: NextRequest,
): Promise<NextResponse> {
  try {
    const category = request.nextUrl.searchParams.get(
      "category",
    );

    // ----------------------------------------
    // Return the complete wallpaper gallery
    // ----------------------------------------

    if (!category || category === "all") {
      const wallpapers = await getWallpaperGallery();

      return jsonResponse({
        success: true,
        total: wallpapers.length,
        wallpapers,
      });
    }


    // ----------------------------------------
    // Validate requested category
    // ----------------------------------------

    if (!isWallpaperCategoryId(category)) {
      return jsonResponse(
        {
          success: false,
          error: "The requested wallpaper category is invalid.",
        },
        400,
      );
    }


    // ----------------------------------------
    // Return one category
    // ----------------------------------------

    const wallpapers = await getWallpapersByCategory(
      category,
    );

    return jsonResponse({
      success: true,
      category,
      total: wallpapers.length,
      wallpapers,
    });
  } catch (error) {
    console.error(
      "Wallpaper API request failed:",
      error,
    );

    if (error instanceof UnsplashApiError) {
      return jsonResponse(
        {
          success: false,
          error: error.message,
        },
        error.status,
      );
    }

    return jsonResponse(
      {
        success: false,
        error: getSafeErrorMessage(
          error,
          "The wallpaper gallery is temporarily unavailable.",
        ),
      },
      500,
    );
  }
}
