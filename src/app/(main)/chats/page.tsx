/* ==========================================
   ELORA — CHATS PAGE
   File #37
   Rose Editorial redesign
   Elora AI integration
   ========================================== */

import { AlertCircle } from "lucide-react";

import { getAuthContext } from "@/lib/supabase/auth";
import { createSignedStorageUrls, STORAGE_BUCKETS } from "@/lib/storage";

import Chats, { type ChatListItem } from "@/components/chats";

export default async function ChatsPage() {
  const { supabase, user, error: authError } = await getAuthContext();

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
            We couldn&apos;t verify your account. Please sign in again to view your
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

  const conversationIds = memberships.map((membership) => membership.conversation_id);

  type MessagePreview = {
    id: string;
    conversation_id: string;
    sender_id: string;
    body: string | null;
    message_type: ChatListItem["type"] | "text" | "image" | "video" | "audio" | "file" | "system";
    created_at: string;
    deleted_at: string | null;
  };

  const latestMessageMap = new Map<string, MessagePreview | null>();
  const unreadCounts = new Map<string, number>();
  const { data: summaries, error: summaryError } = await supabase.rpc("get_chat_list_summaries");

  if (!summaryError && summaries) {
    for (const summary of summaries) {
      latestMessageMap.set(summary.conversation_id, summary.latest_message_id ? {
        id: summary.latest_message_id,
        conversation_id: summary.conversation_id,
        sender_id: summary.latest_sender_id ?? "",
        body: summary.latest_body,
        message_type: summary.latest_message_type ?? "text",
        created_at: summary.latest_created_at ?? "",
        deleted_at: summary.latest_deleted_at,
      } : null);
      unreadCounts.set(summary.conversation_id, Number(summary.unread_count) || 0);
    }
  } else {
    // The summary function is supplied by the optional performance migration.
    // Keep the list usable against databases that have only the base schema.
    const batches = Array.from(
      { length: Math.ceil(memberships.length / 40) },
      (_, index) => memberships.slice(index * 40, (index + 1) * 40),
    );
    const [latestMessageResults, unreadResults] = await Promise.all([
      Promise.all(conversationIds.map(async (conversationId) => ({
        conversationId,
        result: await supabase
          .from("messages")
          .select("id, conversation_id, sender_id, body, message_type, created_at, deleted_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle(),
      }))),
      Promise.all(batches.map(async (batch) => {
        const filters = batch.map((membership) => {
          const clauses = [
            `conversation_id.eq.${membership.conversation_id}`,
            `sender_id.neq.${user.id}`,
            "deleted_at.is.null",
          ];
          if (membership.last_read_at) clauses.push(`created_at.gt.${membership.last_read_at}`);
          return `and(${clauses.join(",")})`;
        });
        const rows: { conversation_id: string }[] = [];
        let offset = 0;
        while (true) {
          const { data, error } = await supabase
            .from("messages")
            .select("conversation_id")
            .or(filters.join(","))
            .order("conversation_id")
            .range(offset, offset + 999);
          if (error) return { rows, error };
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) break;
          offset += data.length;
        }
        return { rows, error: null };
      })),
    ]);

    for (const { conversationId, result } of latestMessageResults) {
      if (!result.error) latestMessageMap.set(conversationId, result.data);
    }
    for (const { rows, error } of unreadResults) {
      if (error) continue;
      for (const row of rows) unreadCounts.set(row.conversation_id, (unreadCounts.get(row.conversation_id) ?? 0) + 1);
    }
  }

  // 3. LOAD CONVERSATIONS AND MEMBERS IN PARALLEL

  const [conversationsResult, membersResult] = await Promise.all([
      supabase
        .from("conversations")
        .select("id, type, title, avatar_path, last_message_at, created_at")
        .in("id", conversationIds)
        .neq("type", "ai"),

      supabase
        .from("conversation_members")
        .select("conversation_id, user_id, role")
        .in("conversation_id", conversationIds),
    ]);

  if (
    conversationsResult.error ||
    membersResult.error
  ) {
    console.error("Chats data query failed:", {
      conversations: conversationsResult.error,
      members: membersResult.error,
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
            We couldn&apos;t retrieve your chat information. Please refresh the
            page and try again.
          </p>
        </div>
      </div>
    );
  }

  const conversations = conversationsResult.data ?? [];
  const conversationMembers = membersResult.data ?? [];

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

  // 5. GENERATE PRIVATE AVATAR URLS IN ONE STORAGE REQUEST

  const avatarPaths = [
    ...(profiles ?? []).map((profile) => profile.avatar_path),
    ...conversations.map((conversation) => conversation.avatar_path),
  ];

  const uniqueAvatarPaths = [
    ...new Set(avatarPaths.filter((path): path is string => Boolean(path))),
  ];

  let avatarUrlMap = new Map<string, string>();

  if (uniqueAvatarPaths.length > 0) {
    try {
      const avatarFiles = await createSignedStorageUrls(
        supabase,
        STORAGE_BUCKETS.avatars,
        uniqueAvatarPaths,
        3600,
      );
      avatarUrlMap = new Map(
        avatarFiles.map((file) => [file.path, file.signedUrl]),
      );
    } catch (error) {
      console.error("Chat avatar URLs could not be created:", error);
    }
  }

  // 6. INDEX MEMBERSHIP SETTINGS AND MESSAGE SUMMARIES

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

    const membership = membershipMap.get(conversation.id);
    const latestMessage = latestMessageMap.get(conversation.id) ?? null;

    const directProfile =
      conversation.type === "direct" ? otherProfiles[0] : null;

    const displayName = conversation.type === "ai"
      ? (conversation.title ?? "Elora AI")
      : conversation.type === "group"
        ? (conversation.title ?? "Group conversation")
        : directProfile?.display_name ||
          (directProfile?.username
            ? `@${directProfile.username}`
            : "Unknown user");

    const avatarPath = conversation.type === "ai"
      ? null
      : conversation.type === "group"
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
      unreadCount: unreadCounts.get(conversation.id) ?? 0,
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
