"use server";

import { createClient } from "@/lib/supabase/server";
import { isSafeStoragePath, normalizePlainText } from "@/lib/security";
import type { ActionResult, StoryAudience, StoryType } from "@/types";

interface CreateStoryInput {
  mediaPath: string | null;
  textContent: string | null;
  storyType: StoryType;
  audience: StoryAudience;
}

export async function createStoryAction(
  input: CreateStoryInput,
): Promise<ActionResult<{ id: string }>> {
  if (
    !input ||
    !["text", "image", "video"].includes(input.storyType) ||
    !["everyone", "friends"].includes(input.audience) ||
    (input.mediaPath !== null && typeof input.mediaPath !== "string") ||
    (input.textContent !== null && typeof input.textContent !== "string")
  ) {
    return { success: false, error: "The story information is invalid." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: "Please sign in again to publish a story." };
  }

  const mediaPath = input.mediaPath;
  const textContent = normalizePlainText(input.textContent ?? "", 700) || null;

  if (
    (input.storyType === "text" && !textContent) ||
    (input.storyType !== "text" && !mediaPath)
  ) {
    return {
      success: false,
      error: "Add text or valid media before publishing your story.",
    };
  }

  if (
    mediaPath &&
    (!isSafeStoragePath(mediaPath) || !mediaPath.startsWith(`${user.id}/`))
  ) {
    return { success: false, error: "The story media path is invalid." };
  }

  const { data, error } = await supabase
    .from("stories")
    .insert({
      author_id: user.id,
      media_path: mediaPath,
      text_content: textContent,
      story_type: input.storyType,
      audience: input.audience,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("Story creation failed:", error);
    return {
      success: false,
      error: error?.message ?? "Your story could not be published.",
    };
  }

  return { success: true, data: { id: data.id } };
}
