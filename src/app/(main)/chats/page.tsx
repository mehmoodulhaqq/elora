/* ==========================================
   ELORA — CHATS PAGE
   File #37
   Rose Editorial redesign
   Elora AI integration
   ========================================== */

import { AlertCircle } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { createSignedStorageUrl, STORAGE_BUCKETS } from "@/lib/storage";

import Chats, { type ChatListItem } from "@/components/chats";

export default async function ChatsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return (
      <div className="mx-auto flex min-h-[420px] w-full max-w-5xl items-center justify-center px-5 py-12">
        <div className="app-surface w-full max-w-md rounded-[26px] p-7 text-center shadow-sm sm:p-9">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertCircle size={24} strokeWidth={1.8} />
          </div>

          <h1 className="mt-5 text-lg font-semibold tracking-tight">
            Session verification failed
          </h1>

          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            We couldn't verify your account. Please sign in again to view your
            conversations.
          </p>
        </div>
      </div>
    );
  }

  // 2. LOAD ACTIVE CONVERSATION MEMBERSHIPS

  const { data: memberships, error: membershipError } = await supabase
    .from("conversation_members")
    .select("conversation_id, last_read_at, pinned_at, archived_at")
    .eq("user_id", user.id)
    .is("archived_at", null);

  if (membershipError) {
    console.error("Chats membership query failed:", membershipError);

    return (
      <div className="mx-auto flex min-h-[420px] w-full max-w-5xl items-center justify-center px-5 py-12">
        <div className="app-surface w-full max-w-md rounded-[26px] p-7 text-center shadow-sm sm:p-9">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertCircle size={24} strokeWidth={1.8} />
          </div>

          <h1 className="mt-5 text-lg font-semibold tracking-tight">
            Unable to load your chats
          </h1>

          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            Something went wrong while retrieving your conversations. Please
            refresh the page and try again.
          </p>
        </div>
      </div>
    );
  }

  // Elora AI must remain visible even when the user has no regular chats.
  // An empty conversation list is valid and is handled by the Chats component.

  if (!memberships?.length) {
    return <Chats currentUserId={user.id} conversations={[]} />;
  }

  const conversationIds = memberships.map(
    (membership) => membership.conversation_id,
  );

  // 3. LOAD CONVERSATIONS AND MEMBERS

  const [conversationsResult, membersResult, messagesResult] =
    await Promise.all([
      supabase
        .from("conversations")
        .select("id, type, title, avatar_path, last_message_at, created_at")
        .in("id", conversationIds),

      supabase
        .from("conversation_members")
        .select("conversation_id, user_id, role")
        .in("conversation_id", conversationIds),

      supabase
        .from("messages")
        .select(
          "id, conversation_id, sender_id, body, message_type, created_at, deleted_at",
        )
        .in("conversation_id", conversationIds)
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

  if (
    conversationsResult.error ||
    membersResult.error ||
    messagesResult.error
  ) {
    console.error("Chats data query failed:", {
      conversations: conversationsResult.error,
      members: membersResult.error,
      messages: messagesResult.error,
    });

    return (
      <div className="mx-auto flex min-h-[420px] w-full max-w-5xl items-center justify-center px-5 py-12">
        <div className="app-surface w-full max-w-md rounded-[26px] p-7 text-center shadow-sm sm:p-9">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertCircle size={24} strokeWidth={1.8} />
          </div>

          <h1 className="mt-5 text-lg font-semibold tracking-tight">
            Unable to load conversations
          </h1>

          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            We couldn't retrieve your chat information. Please refresh the
            page and try again.
          </p>
        </div>
      </div>
    );
  }

  const conversations = conversationsResult.data ?? [];
  const conversationMembers = membersResult.data ?? [];
  const messages = messagesResult.data ?? [];

  // 4. FIND OTHER PARTICIPANTS

  const otherUserIds = [
    ...new Set(
      conversationMembers
        .filter((member) => member.user_id !== user.id)
        .map((member) => member.user_id),
    ),
  ];

  const { data: profiles, error: profilesError } = otherUserIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_path")
        .in("id", otherUserIds)
    : { data: [], error: null };

  if (profilesError) {
    console.error("Chat profiles query failed:", profilesError);
  }

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile]),
  );

  // 5. GENERATE PRIVATE AVATAR URLS

  async function getAvatarUrl(path: string | null): Promise<string | null> {
    if (!path) return null;

    try {
      const result = await createSignedStorageUrl(
        supabase,
        STORAGE_BUCKETS.avatars,
        path,
        3600,
      );

      return result.signedUrl;
    } catch {
      return null;
    }
  }

  const avatarPaths = [
    ...(profiles ?? []).map((profile) => profile.avatar_path),
    ...conversations.map((conversation) => conversation.avatar_path),
  ];

  const uniqueAvatarPaths = [
    ...new Set(avatarPaths.filter((path): path is string => Boolean(path))),
  ];

  const avatarEntries = await Promise.all(
    uniqueAvatarPaths.map(
      async (path) => [path, await getAvatarUrl(path)] as const,
    ),
  );

  const avatarUrlMap = new Map(avatarEntries);

  // 6. FIND THE LATEST MESSAGE PER CONVERSATION

  const latestMessageMap = new Map<string, (typeof messages)[number]>();

  for (const message of messages) {
    if (!latestMessageMap.has(message.conversation_id)) {
      latestMessageMap.set(message.conversation_id, message);
    }
  }

  // 7. CALCULATE UNREAD COUNTS

  const unreadEntries = await Promise.all(
    memberships.map(async (membership) => {
      let query = supabase
        .from("messages")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("conversation_id", membership.conversation_id)
        .neq("sender_id", user.id)
        .is("deleted_at", null);

      if (membership.last_read_at) {
        query = query.gt("created_at", membership.last_read_at);
      }

      const { count, error } = await query;

      if (error) {
        console.error("Unread count query failed:", error);
      }

      return [membership.conversation_id, count ?? 0] as const;
    }),
  );

  const unreadCountMap = new Map(unreadEntries);

  const membershipMap = new Map(
    memberships.map((membership) => [membership.conversation_id, membership]),
  );

  // 8. PREPARE CHAT LIST DATA

  const chatItems: ChatListItem[] = conversations.map((conversation) => {
    const members = conversationMembers.filter(
      (member) => member.conversation_id === conversation.id,
    );

    const otherMembers = members.filter((member) => member.user_id !== user.id);

    const otherProfiles = otherMembers
      .map((member) => profileMap.get(member.user_id))
      .filter((profile): profile is NonNullable<typeof profiles>[number] =>
        Boolean(profile),
      );

    const latestMessage = latestMessageMap.get(conversation.id);
    const membership = membershipMap.get(conversation.id);

    const directProfile =
      conversation.type === "direct" ? otherProfiles[0] : null;

    const displayName =
      conversation.type === "group"
        ? (conversation.title ?? "Group conversation")
        : directProfile?.display_name ||
          (directProfile?.username
            ? `@${directProfile.username}`
            : "Unknown user");

    const avatarPath =
      conversation.type === "group"
        ? conversation.avatar_path
        : (directProfile?.avatar_path ?? null);

    const senderProfile = latestMessage
      ? profileMap.get(latestMessage.sender_id)
      : null;

    let lastMessage = "Start a conversation";

    if (latestMessage) {
      if (latestMessage.deleted_at) {
        lastMessage = "Message deleted";
      } else if (latestMessage.message_type !== "text") {
        const previews: Record<string, string> = {
          image: "Photo",
          video: "Video",
          audio: "Voice message",
          file: "File attachment",
          system: "Conversation update",
          ai: "Elora AI message",
        };

        lastMessage = previews[latestMessage.message_type] ?? "New message";
      } else {
        lastMessage = latestMessage.body?.trim() || "Message";
      }

      if (
        conversation.type === "group" &&
        latestMessage.sender_id !== user.id
      ) {
        const senderName =
          senderProfile?.display_name || senderProfile?.username || "Member";

        lastMessage = `${senderName}: ${lastMessage}`;
      } else if (latestMessage.sender_id === user.id) {
        lastMessage = `You: ${lastMessage}`;
      }
    }

    return {
      id: conversation.id,
      type: conversation.type,
      title: displayName,
      username: directProfile?.username ?? null,
      avatarUrl: avatarPath ? (avatarUrlMap.get(avatarPath) ?? null) : null,
      lastMessage,
      lastMessageAt: latestMessage?.created_at ?? conversation.last_message_at,
      unreadCount: unreadCountMap.get(conversation.id) ?? 0,
      pinned: Boolean(membership?.pinned_at),
      memberCount: members.length,
    };
  });

  // 9. SORT CONVERSATIONS

  chatItems.sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }

    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;

    return bTime - aTime;
  });

  // 10. RENDER

  return <Chats currentUserId={user.id} conversations={chatItems} />;
}