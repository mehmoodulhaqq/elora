
/* ==========================================
   ELORA — PROFILE PAGE
   ========================================== */

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { createSignedStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";

import ProfileScreen from "@/components/profile-screen";
import GroupsFriends from "@/components/groups-friends";

import type { Profile } from "@/types";

import type {
  IncomingFriendRequest,
  SocialProfile,
} from "@/app/actions/social";

// ==========================================
// 1. PROFILE IMAGE HELPER
// ==========================================

async function getSignedImageUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bucket: typeof STORAGE_BUCKETS.avatars | typeof STORAGE_BUCKETS.banners,
  path: string | null,
): Promise<string | null> {
  if (!path) return null;

  try {
    const result = await createSignedStorageUrl(
      supabase,
      bucket,
      path,
      3600,
    );

    return result.signedUrl;
  } catch (error) {
    console.error("Profile image URL creation failed:", error);
    return null;
  }
}

// ==========================================
// 2. PROFILE MAPPER
// ==========================================

function mapSocialProfile(
  profile: Profile,
  avatarUrl: string | null,
): SocialProfile {
  return {
    id: profile.id,
    username: profile.username,
    displayName:
      profile.display_name || profile.username || "Elora member",
    avatarUrl,
  };
}

// ==========================================
// 3. PROFILE PAGE
// ==========================================

export default async function ProfilePage() {
  const supabase = await createClient();

  // ----------------------------------------
  // Authenticate user
  // ----------------------------------------

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }

  // ----------------------------------------
  // Load current profile
  // ----------------------------------------

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Profile query failed:", profileError);
    throw new Error("Your profile could not be loaded.");
  }

  if (!profile) {
    redirect("/onboarding");
  }

  // ----------------------------------------
  // Load friendships
  // ----------------------------------------

  const { data: friendships, error: friendshipsError } =
    await supabase
      .from("friendships")
      .select("user_low, user_high")
      .or(`user_low.eq.${user.id},user_high.eq.${user.id}`);

  if (friendshipsError) {
    console.error("Friendship query failed:", friendshipsError);
    throw new Error("Your friends could not be loaded.");
  }

  const friendIds = [
    ...new Set(
      (friendships ?? []).map((friendship) =>
        friendship.user_low === user.id
          ? friendship.user_high
          : friendship.user_low,
      ),
    ),
  ];

  // ----------------------------------------
  // Load friend profiles
  // ----------------------------------------

  const { data: friendProfiles, error: friendProfilesError } =
    friendIds.length > 0
      ? await supabase
          .from("profiles")
          .select(
            "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
          )
          .in("id", friendIds)
      : {
          data: [] as Profile[],
          error: null,
        };

  if (friendProfilesError) {
    console.error("Friend profile query failed:", friendProfilesError);
    throw new Error("Your friends could not be loaded.");
  }

  // ----------------------------------------
  // Load incoming friend requests
  // ----------------------------------------

  const { data: requests, error: requestsError } =
    await supabase
      .from("friend_requests")
      .select("id, sender_id")
      .eq("recipient_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(50);

  if (requestsError) {
    console.error("Incoming friend request query failed:", requestsError);
    throw new Error("Your friend requests could not be loaded.");
  }

  const requesterIds = [
    ...new Set((requests ?? []).map((request) => request.sender_id)),
  ];

  // ----------------------------------------
  // Load requester profiles
  // ----------------------------------------

  const { data: requesterProfiles, error: requesterProfilesError } =
    requesterIds.length > 0
      ? await supabase
          .from("profiles")
          .select(
            "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
          )
          .in("id", requesterIds)
      : {
          data: [] as Profile[],
          error: null,
        };

  if (requesterProfilesError) {
    console.error(
      "Requester profile query failed:",
      requesterProfilesError,
    );

    throw new Error("Friend request profiles could not be loaded.");
  }

  // ----------------------------------------
  // Generate signed image URLs
  // ----------------------------------------

  const allProfiles = [
    profile,
    ...(friendProfiles ?? []),
    ...(requesterProfiles ?? []),
  ];

  const uniqueProfiles = [
    ...new Map(
      allProfiles.map((item) => [item.id, item]),
    ).values(),
  ];

  const avatarPaths = [
    ...new Set(
      uniqueProfiles
        .map((item) => item.avatar_path)
        .filter((path): path is string => Boolean(path)),
    ),
  ];

  const avatarEntries = await Promise.all(
    avatarPaths.map(
      async (path) =>
        [
          path,
          await getSignedImageUrl(
            supabase,
            STORAGE_BUCKETS.avatars,
            path,
          ),
        ] as const,
    ),
  );

  const avatarUrlMap = new Map(avatarEntries);

  const bannerUrl = await getSignedImageUrl(
    supabase,
    STORAGE_BUCKETS.banners,
    profile.banner_path,
  );

  // ----------------------------------------
  // Map friends
  // ----------------------------------------

  const friends: SocialProfile[] = (
    friendProfiles ?? []
  ).map((friend) =>
    mapSocialProfile(
      friend,
      friend.avatar_path
        ? (avatarUrlMap.get(friend.avatar_path) ?? null)
        : null,
    ),
  );

  // ----------------------------------------
  // Map incoming requests
  // ----------------------------------------

  const requesterMap = new Map(
    (requesterProfiles ?? []).map((requester) => [
      requester.id,
      requester,
    ]),
  );

  const incomingRequests: IncomingFriendRequest[] = (
    requests ?? []
  ).flatMap((request) => {
    const requester = requesterMap.get(request.sender_id);

    if (!requester) return [];

    return [
      {
        id: request.id,
        profile: mapSocialProfile(
          requester,
          requester.avatar_path
            ? (avatarUrlMap.get(requester.avatar_path) ?? null)
            : null,
        ),
      },
    ];
  });

  // ----------------------------------------
  // Current profile avatar
  // ----------------------------------------

  const avatarUrl = profile.avatar_path
    ? (avatarUrlMap.get(profile.avatar_path) ?? null)
    : null;

  // ========================================
  // 4. RENDER
  // ========================================

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-5 lg:p-8">
      <ProfileScreen
        profile={profile as Profile}
        avatarUrl={avatarUrl}
        bannerUrl={bannerUrl}
      />

      <GroupsFriends
        currentUserId={user.id}
        friends={friends}
        incomingRequests={incomingRequests}
      />
    </main>
  );
}
