
/* ==========================================
   ELORA — UPDATES FEED PAGE
   Redesigned — Rose Editorial
   ========================================== */

import { getAuthContext } from "@/lib/supabase/auth";
import { createSignedStorageUrls, STORAGE_BUCKETS } from "@/lib/storage";

import Updates, { type StoryFeedItem } from "@/components/updates";

import type { Profile, Story } from "@/types";

// ==========================================
// 1. PROFILE DISPLAY TYPE
// ==========================================

interface StoryAuthor {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
}

// ==========================================
// 2. SIGNED MEDIA URL
// ==========================================

// ==========================================
// 3. SIGNED AVATAR URL
// ==========================================

// ==========================================
// 4. PAGE
// ==========================================

export default async function UpdatesPage() {
  const { supabase, user, error: authError } = await getAuthContext();

  if (authError || !user) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <div className="app-surface rounded-2xl border border-border/60 p-6 sm:p-8">
          <div className="mb-4 flex size-11 items-center justify-center rounded-2xl bg-secondary text-primary">
            <span className="text-lg font-bold">E</span>
          </div>

          <h2 className="font-semibold">
            Your session could not be verified
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Please sign in again to view updates.
          </p>
        </div>
      </div>
    );
  }

  // ========================================
  // 5. LOAD ACTIVE STORIES
  // ========================================

  const { data: stories, error: storiesError } = await supabase
    .from("stories")
    .select(
      "id, author_id, media_path, text_content, story_type, audience, created_at, expires_at",
    )
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(200);

  if (storiesError) {
    console.error("Updates feed query failed:", storiesError);

    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <div className="app-surface rounded-2xl border border-border/60 p-6 sm:p-8">
          <h2 className="font-semibold">Unable to load updates</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please refresh the page and try again.
          </p>
        </div>
      </div>
    );
  }

  const storyRows = (stories ?? []) as Story[];

  if (storyRows.length === 0) {
    return <Updates currentUserId={user.id} stories={[]} />;
  }

  // ========================================
  // 6. LOAD AUTHORS AND STORY VIEWS IN PARALLEL
  // ========================================

  const authorIds = [...new Set(storyRows.map((story) => story.author_id))];
  const storyIds = storyRows.map((story) => story.id);
  const storyMediaPaths = [
    ...new Set(
      storyRows
        .map((story) => story.media_path)
        .filter((path): path is string => Boolean(path)),
    ),
  ];

  const [profilesResult, viewerRowsResult, ownStoryViewsResult, mediaFiles] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
        )
        .in("id", authorIds),
      supabase
        .from("story_views")
        .select("story_id")
        .eq("viewer_id", user.id)
        .in("story_id", storyIds),
      supabase
        .from("story_views")
        .select("story_id")
        .in("story_id", storyIds),
      storyMediaPaths.length > 0
        ? createSignedStorageUrls(
            supabase,
            STORAGE_BUCKETS.storyMedia,
            storyMediaPaths,
            3600,
          ).catch((error: unknown) => {
            console.error("Story media URLs could not be created:", error);
            return [];
          })
        : Promise.resolve([]),
    ]);

  const { data: profiles, error: profilesError } = profilesResult;

  if (profilesError) {
    console.error("Story authors query failed:", profilesError);
    return <Updates currentUserId={user.id} stories={[]} />;
  }

  const profileMap = new Map(
    ((profiles ?? []) as Profile[]).map((profile) => [profile.id, profile]),
  );

  const { data: viewerRows, error: viewerError } = viewerRowsResult;
  const { data: ownStoryViews, error: ownViewsError } = ownStoryViewsResult;

  if (viewerError) {
    console.error("Story viewed-state query failed:", viewerError);
  }

  if (ownViewsError) {
    console.error("Story view counts query failed:", ownViewsError);
  }

  const viewedStoryIds = new Set(
    (viewerRows ?? []).map((row) => row.story_id),
  );

  const viewCounts = new Map<string, number>();

  for (const row of ownStoryViews ?? []) {
    viewCounts.set(
      row.story_id,
      (viewCounts.get(row.story_id) ?? 0) + 1,
    );
  }

  // ========================================
  // 8. BUILD AVATAR URL MAP
  // ========================================

  const authorAvatarPaths = [
    ...new Set(
      ((profiles ?? []) as Profile[])
        .map((profile) => profile.avatar_path)
        .filter((path): path is string => Boolean(path)),
    ),
  ];

  const avatarFiles = await (
    authorAvatarPaths.length > 0
      ? createSignedStorageUrls(
          supabase,
          STORAGE_BUCKETS.avatars,
          authorAvatarPaths,
          3600,
        ).catch((error: unknown) => {
          console.error("Story author avatar URLs could not be created:", error);
          return [];
        })
      : Promise.resolve([]),
  );

  const avatarUrlMap = new Map(
    avatarFiles.map((file) => [file.path, file.signedUrl]),
  );
  const storyMediaUrlMap = new Map(
    mediaFiles.map((file) => [file.path, file.signedUrl]),
  );

  // ========================================
  // 9. BUILD STORY FEED ITEMS
  // ========================================

  const feedItems: StoryFeedItem[] = await Promise.all(
    storyRows.map(async (story) => {
      const profile = profileMap.get(story.author_id);

      const author: StoryAuthor = {
        id: story.author_id,
        username: profile?.username ?? null,
        displayName:
          profile?.display_name || profile?.username || "Elora member",
        avatarUrl: profile?.avatar_path
          ? (avatarUrlMap.get(profile.avatar_path) ?? null)
          : null,
      };

      const mediaUrl = story.media_path
        ? storyMediaUrlMap.get(story.media_path) ?? null
        : null;

      return {
        id: story.id,
        author,
        textContent: story.text_content,
        storyType: story.story_type,
        audience: story.audience,
        createdAt: story.created_at,
        expiresAt: story.expires_at,
        mediaPath: story.media_path,
        mediaUrl,
        viewed: viewedStoryIds.has(story.id),
        viewCount: viewCounts.get(story.id) ?? 0,
        isOwnStory: story.author_id === user.id,
      };
    }),
  );

  // ========================================
  // 10. RENDER
  // ========================================

  return <Updates currentUserId={user.id} stories={feedItems} />;
}
