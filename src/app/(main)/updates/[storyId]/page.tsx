/* ==========================================
   ELORA — INDIVIDUAL STORY PAGE
   File #50
   ========================================== */

import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import {
  createSignedStorageUrl,
  STORAGE_BUCKETS,
} from "@/lib/storage";

import { StoryViewer } from "@/components/updates";

import type { Profile, Story } from "@/types";


// ==========================================
// 1. PAGE PROPS
// ==========================================

interface StoryPageProps {
  params: Promise<{
    storyId: string;
  }>;
}


// ==========================================
// 2. PAGE
// ==========================================

export default async function StoryPage({
  params,
}: StoryPageProps) {
  const { storyId } = await params;

  const supabase = await createClient();

  // ----------------------------------------
  // Authenticate viewer
  // ----------------------------------------

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }


  // ----------------------------------------
  // Load story through RLS
  // ----------------------------------------

  const {
    data: storyData,
    error: storyError,
  } = await supabase
    .from("stories")
    .select(
      "id, author_id, media_path, text_content, story_type, audience, created_at, expires_at",
    )
    .eq("id", storyId)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (storyError || !storyData) {
    notFound();
  }

  const story = storyData as Story;


  // ----------------------------------------
  // Load story author
  // ----------------------------------------

  const {
    data: authorData,
    error: authorError,
  } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
    )
    .eq("id", story.author_id)
    .maybeSingle();

  if (authorError || !authorData) {
    notFound();
  }

  const author = authorData as Profile;


  // ----------------------------------------
  // Generate media URL
  // ----------------------------------------

  let mediaUrl: string | null = null;

  if (story.media_path) {
    try {
      const media = await createSignedStorageUrl(
        supabase,
        STORAGE_BUCKETS.storyMedia,
        story.media_path,
        3600,
      );

      mediaUrl = media.signedUrl;
    } catch (error) {
      console.error("Story media URL failed:", error);
    }
  }


  // ----------------------------------------
  // Generate avatar URL
  // ----------------------------------------

  let avatarUrl: string | null = null;

  if (author.avatar_path) {
    try {
      const avatar = await createSignedStorageUrl(
        supabase,
        STORAGE_BUCKETS.avatars,
        author.avatar_path,
        3600,
      );

      avatarUrl = avatar.signedUrl;
    } catch (error) {
      console.error("Story author avatar URL failed:", error);
    }
  }


  // ----------------------------------------
  // Record story view
  // ----------------------------------------

  if (story.author_id !== user.id) {
    const { error: viewError } = await supabase
      .from("story_views")
      .insert({
        story_id: story.id,
        viewer_id: user.id,
      });

    // A duplicate means this user has already
    // viewed this story. It is not a fatal error.

    if (viewError && viewError.code !== "23505") {
      console.error("Story view could not be recorded:", viewError);
    }
  }


  // ----------------------------------------
  // Render story
  // ----------------------------------------

  return (
    <StoryViewer
      currentUserId={user.id}
      story={{
        id: story.id,
        author: {
          id: author.id,
          username: author.username,
          displayName:
            author.display_name ||
            author.username ||
            "Elora member",
          avatarUrl,
        },
        textContent: story.text_content,
        storyType: story.story_type,
        audience: story.audience,
        createdAt: story.created_at,
        expiresAt: story.expires_at,
        mediaPath: story.media_path,
        mediaUrl,
        viewed: true,
        viewCount: 0,
        isOwnStory: story.author_id === user.id,
      }}
    />
  );
}