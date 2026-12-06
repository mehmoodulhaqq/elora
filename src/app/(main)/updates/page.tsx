
/* ==========================================
   ELORA — UPDATES FEED PAGE
   Redesigned — Rose Editorial
   ========================================== */

import { createClient } from "@/lib/supabase/server";
import { createSignedStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";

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

async function getStoryMediaUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string | null,
): Promise<string | null> {
  if (!path) return null;

  try {
    const result = await createSignedStorageUrl(
      supabase,
      STORAGE_BUCKETS.storyMedia,
      path,
      3600,
    );

    return result.signedUrl;
  } catch (error) {
    console.error("Story media URL creation failed:", error);
    return null;
  }
}

// ==========================================
// 3. SIGNED AVATAR URL
// ==========================================

async function getAvatarUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string | null,
): Promise<string | null> {
  if (!path) return null;

  try {
    const result = await createSignedStorageUrl(
      supabase,
      STORAGE_BUCKETS.avatars,
      path,
      3600,
    );

    return result.signedUrl;
  } catch (error) {
    console.error("Story author avatar URL failed:", error);
    return null;
  }
}

// ==========================================
// 4. PAGE
// ==========================================

export default async function UpdatesPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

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
  // 6. LOAD AUTHORS
  // ========================================

  const authorIds = [...new Set(storyRows.map((story) => story.author_id))];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
    )
    .in("id", authorIds);

  if (profilesError) {
    console.error("Story authors query failed:", profilesError);
    return <Updates currentUserId={user.id} stories={[]} />;
  }

  const profileMap = new Map(
    ((profiles ?? []) as Profile[]).map((profile) => [profile.id, profile]),
  );

  // ========================================
  // 7. LOAD STORY VIEWS
  // ========================================

  const storyIds = storyRows.map((story) => story.id);

  const [
    { data: viewerRows, error: viewerError },
    { data: ownStoryViews, error: ownViewsError },
  ] = await Promise.all([
    supabase
      .from("story_views")
      .select("story_id")
      .eq("viewer_id", user.id)
      .in("story_id", storyIds),

    supabase
      .from("story_views")
      .select("story_id")
      .in("story_id", storyIds),
  ]);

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

  const avatarEntries = await Promise.all(
    authorAvatarPaths.map(
      async (path) =>
        [path, await getAvatarUrl(supabase, path)] as const,
    ),
  );

  const avatarUrlMap = new Map(avatarEntries);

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

      const mediaUrl = await getStoryMediaUrl(
        supabase,
        story.media_path,
      );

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
