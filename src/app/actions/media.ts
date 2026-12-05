"use server";

/* ==========================================
   ELORA — MEDIA SERVER ACTIONS
   File #47
   ========================================== */

import { createClient } from "@/lib/supabase/server";

import {
  STORAGE_BUCKETS,
  uploadUserFile,
  createSignedStorageUrl,
  removeStoredFile,
} from "@/lib/storage";

import type { ActionResult } from "@/types";


// ==========================================
// 1. TYPES
// ==========================================

interface UploadedProfileMedia {
  path: string;
  url: string;
}

type ProfileMediaKind = "avatar" | "banner";


// ==========================================
// 2. UPLOAD POLICIES
// ==========================================

const MEDIA_POLICIES = {
  avatar: {
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
    ],
    maxBytes: 5 * 1024 * 1024,
  },

  banner: {
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
    ],
    maxBytes: 10 * 1024 * 1024,
  },
} as const;


// ==========================================
// 3. AUTHENTICATE USER
// ==========================================

async function getAuthenticatedMediaContext() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("AUTH_REQUIRED");
  }

  return {
    supabase,
    user,
  };
}


// ==========================================
// 4. UPLOAD PROFILE MEDIA
// ==========================================

async function uploadProfileMedia(
  kind: ProfileMediaKind,
  file: File,
): Promise<ActionResult<UploadedProfileMedia>> {
  if (
    typeof File === "undefined" ||
    !(file instanceof File)
  ) {
    return {
      success: false,
      error: "Please select a valid image.",
    };
  }

  const policy = MEDIA_POLICIES[kind];

  if (!file.size || file.size > policy.maxBytes) {
    return {
      success: false,
      error:
        kind === "avatar"
          ? "Profile pictures must be smaller than 5 MB."
          : "Profile banners must be smaller than 10 MB.",
    };
  }

  try {
    const { supabase, user } =
      await getAuthenticatedMediaContext();

    // ----------------------------------------
    // Read the existing profile image
    // ----------------------------------------

    const column =
      kind === "avatar"
        ? "avatar_path"
        : "banner_path";

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select("id, avatar_path, banner_path")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      console.error("Profile media lookup failed:", profileError);

      return {
        success: false,
        error: "Your profile could not be found.",
      };
    }

    const previousPath =
      kind === "avatar"
        ? profile.avatar_path
        : profile.banner_path;

    // ----------------------------------------
    // Upload new image
    // ----------------------------------------

    const bucket =
      kind === "avatar"
        ? STORAGE_BUCKETS.avatars
        : STORAGE_BUCKETS.banners;

    const uploaded = await uploadUserFile(
      supabase,
      {
        userId: user.id,
        bucket,
        file,
        policy,
        cacheControlSeconds: 3600,
      },
    );

    // ----------------------------------------
    // Update profile record
    // ----------------------------------------

    const {
      data: updatedProfile,
      error: updateError,
    } = await supabase
      .from("profiles")
      .update({
        [column]: uploaded.path,
      })
      .eq("id", user.id)
      .select("id")
      .maybeSingle();

    if (updateError || !updatedProfile) {
      console.error(
        "Profile media update failed:",
        updateError,
      );

      // Remove the newly uploaded image if the
      // profile record could not be updated.

      try {
        await removeStoredFile(
          supabase,
          bucket,
          uploaded.path,
        );
      } catch (cleanupError) {
        console.error(
          "New profile image cleanup failed:",
          cleanupError,
        );
      }

      return {
        success: false,
        error: "The image could not be saved to your profile.",
      };
    }

    // ----------------------------------------
    // Generate a signed URL
    // ----------------------------------------

    const signedFile = await createSignedStorageUrl(
      supabase,
      bucket,
      uploaded.path,
      3600,
    );

    // ----------------------------------------
    // Remove previous image after replacement
    // ----------------------------------------

    if (
      previousPath &&
      previousPath !== uploaded.path &&
      previousPath.startsWith(`${user.id}/`)
    ) {
      try {
        await removeStoredFile(
          supabase,
          bucket,
          previousPath,
        );
      } catch (cleanupError) {
        // The profile already points to the new image.
        // A failed cleanup should not undo that update.

        console.error(
          "Previous profile image cleanup failed:",
          cleanupError,
        );
      }
    }

    return {
      success: true,
      data: {
        path: uploaded.path,
        url: signedFile.signedUrl,
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "AUTH_REQUIRED"
    ) {
      return {
        success: false,
        error: "Please sign in before uploading an image.",
      };
    }

    console.error("Profile media upload failed:", error);

    return {
      success: false,
      error: "The image could not be uploaded. Please try again.",
    };
  }
}


// ==========================================
// 5. UPLOAD AVATAR
// ==========================================

export async function uploadAvatarAction(
  file: File,
): Promise<ActionResult<UploadedProfileMedia>> {
  return uploadProfileMedia("avatar", file);
}


// ==========================================
// 6. UPLOAD PROFILE BANNER
// ==========================================

export async function uploadBannerAction(
  file: File,
): Promise<ActionResult<UploadedProfileMedia>> {
  return uploadProfileMedia("banner", file);
}