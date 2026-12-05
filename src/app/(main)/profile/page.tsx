/* ==========================================
   ELORA — PROFILE PAGE
   File #48
   ========================================== */

import { redirect } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  Camera,
  Settings,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

import {
  createSignedStorageUrl,
  STORAGE_BUCKETS,
} from "@/lib/storage";

import GroupsFriends from "@/components/groups-friends";

import type {
  Profile,
} from "@/types";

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
  if (!path) {
    return null;
  }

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
      profile.display_name ||
      profile.username ||
      "Elora member",
    avatarUrl,
  };
}


// ==========================================
// 3. PROFILE PAGE
// ==========================================

export default async function ProfilePage() {
  // ========================================
  // 4. AUTHENTICATE USER
  // ========================================

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/welcome");
  }


  // ========================================
  // 5. LOAD CURRENT PROFILE
  // ========================================

  const {
    data: profile,
    error: profileError,
  } = await supabase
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


  // ========================================
  // 6. LOAD FRIENDSHIPS
  // ========================================

  const {
    data: friendships,
    error: friendshipsError,
  } = await supabase
    .from("friendships")
    .select("user_low, user_high")
    .or(
      `user_low.eq.${user.id},user_high.eq.${user.id}`,
    );

  if (friendshipsError) {
    console.error(
      "Friendship query failed:",
      friendshipsError,
    );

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


  // ========================================
  // 7. LOAD FRIEND PROFILES
  // ========================================

  const {
    data: friendProfiles,
    error: friendProfilesError,
  } = friendIds.length > 0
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
    console.error(
      "Friend profile query failed:",
      friendProfilesError,
    );

    throw new Error("Your friends could not be loaded.");
  }


  // ========================================
  // 8. LOAD INCOMING FRIEND REQUESTS
  // ========================================

  const {
    data: requests,
    error: requestsError,
  } = await supabase
    .from("friend_requests")
    .select("id, sender_id")
    .eq("recipient_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(50);

  if (requestsError) {
    console.error(
      "Incoming friend request query failed:",
      requestsError,
    );

    throw new Error("Your friend requests could not be loaded.");
  }

  const requesterIds = [
    ...new Set(
      (requests ?? []).map((request) => request.sender_id),
    ),
  ];


  // ========================================
  // 9. LOAD REQUESTER PROFILES
  // ========================================

  const {
    data: requesterProfiles,
    error: requesterProfilesError,
  } = requesterIds.length > 0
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


  // ========================================
  // 10. GENERATE SIGNED IMAGE URLS
  // ========================================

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
    avatarPaths.map(async (path) => [
      path,
      await getSignedImageUrl(
        supabase,
        STORAGE_BUCKETS.avatars,
        path,
      ),
    ] as const),
  );

  const avatarUrlMap = new Map(avatarEntries);

  const bannerUrl = await getSignedImageUrl(
    supabase,
    STORAGE_BUCKETS.banners,
    profile.banner_path,
  );


  // ========================================
  // 11. MAP FRIENDS
  // ========================================

  const friends: SocialProfile[] = (
    friendProfiles ?? []
  ).map((friend) =>
    mapSocialProfile(
      friend,
      friend.avatar_path
        ? avatarUrlMap.get(friend.avatar_path) ?? null
        : null,
    ),
  );


  // ========================================
  // 12. MAP INCOMING REQUESTS
  // ========================================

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

    if (!requester) {
      return [];
    }

    return [
      {
        id: request.id,
        profile: mapSocialProfile(
          requester,
          requester.avatar_path
            ? avatarUrlMap.get(requester.avatar_path) ?? null
            : null,
        ),
      },
    ];
  });


  // ========================================
  // 13. CURRENT PROFILE IMAGE
  // ========================================

  const avatarUrl = profile.avatar_path
    ? avatarUrlMap.get(profile.avatar_path) ?? null
    : null;

  const displayName =
    profile.display_name ||
    profile.username ||
    "Elora member";

  const joinedDate = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.created_at));


  // ========================================
  // 14. RENDER PROFILE
  // ========================================

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-5 lg:p-8">

      {/* Page heading */}

      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Your account
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Profile
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Your identity and connections on Elora
          </p>
        </div>

        <Link
          href="/profile/settings"
          aria-label="Profile settings"
          className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
        >
          <Settings size={18} />
        </Link>
      </header>


      {/* Profile card */}

      <section className="app-surface overflow-hidden">

        {/* Banner */}

        <div className="relative h-36 bg-gradient-to-r from-primary/25 via-secondary to-accent sm:h-48">
          {bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={bannerUrl}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />

          <div className="absolute bottom-3 right-3">
            <Link
              href="/profile/settings"
              className="flex items-center gap-2 rounded-lg border border-white/20 bg-black/35 px-3 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/50"
            >
              <Camera size={14} />
              Edit profile
            </Link>
          </div>
        </div>


        {/* Profile information */}

        <div className="px-5 pb-5">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">

            <div className="flex size-24 items-center justify-center overflow-hidden rounded-3xl border-4 border-surface bg-secondary text-3xl font-bold text-secondary-foreground shadow-md">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={`${displayName}'s profile picture`}
                  className="size-full object-cover"
                />
              ) : (
                (displayName[0] ?? "E").toUpperCase()
              )}
            </div>

            <Link
              href="/profile/settings"
              className="mb-1 rounded-xl bg-secondary px-4 py-2 text-xs font-semibold text-secondary-foreground transition hover:opacity-80"
            >
              Edit profile
            </Link>
          </div>

          <div className="mt-4">
            <h2 className="text-xl font-bold">
              {displayName}
            </h2>

            {profile.username && (
              <p className="mt-1 text-sm text-muted-foreground">
                @{profile.username}
              </p>
            )}

            {profile.about && (
              <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                {profile.about}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <UserRound size={14} />
                {friends.length} friends
              </span>

              <span className="inline-flex items-center gap-2">
                <CalendarDays size={14} />
                Joined {joinedDate}
              </span>
            </div>
          </div>
        </div>
      </section>


      {/* Friends and groups */}

      <GroupsFriends
        currentUserId={user.id}
        friends={friends}
        incomingRequests={incomingRequests}
      />

    </main>
  );
}