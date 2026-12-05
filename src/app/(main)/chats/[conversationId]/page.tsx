
/* ==========================================
   ELORA — CONVERSATION PAGE
   File #40
   ========================================== */

import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import {
  createSignedStorageUrl,
  STORAGE_BUCKETS,
} from "@/lib/storage";

import { isValidUuid } from "@/lib/security";


// ==========================================
// 1. PAGE PROPS
// ==========================================

interface ConversationPageProps {
  params: Promise<{
    conversationId: string;
  }>;
}


// ==========================================
// 2. HELPERS
// ==========================================

function formatMessageTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}


function formatConversationDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}


async function getAvatarUrl(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string | null,
): Promise<string | null> {
  if (!path) {
    return null;
  }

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


// ==========================================
// 3. CONVERSATION PAGE
// ==========================================

export default async function ConversationPage({
  params,
}: ConversationPageProps) {
  const { conversationId } = await params;


  // ========================================
  // 4. VALIDATE CONVERSATION ID
  // ========================================

  if (!isValidUuid(conversationId)) {
    notFound();
  }


  // ========================================
  // 5. AUTHENTICATE USER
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
  // 6. VERIFY MEMBERSHIP
  // ========================================

  const {
    data: membership,
    error: membershipError,
  } = await supabase
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    notFound();
  }


  // ========================================
  // 7. LOAD CONVERSATION
  // ========================================

  const {
    data: conversation,
    error: conversationError,
  } = await supabase
    .from("conversations")
    .select(
      "id, type, title, description, avatar_path, created_by, created_at",
    )
    .eq("id", conversationId)
    .maybeSingle();

  if (conversationError || !conversation) {
    notFound();
  }


  // ========================================
  // 8. LOAD PARTICIPANTS
  // ========================================

  const {
    data: members,
    error: membersError,
  } = await supabase
    .from("conversation_members")
    .select("user_id, role, joined_at")
    .eq("conversation_id", conversationId);

  if (membersError) {
    console.error(
      "Conversation members query failed:",
      membersError,
    );

    throw new Error("Could not load conversation participants.");
  }

  const participantIds = [
    ...new Set(
      (members ?? []).map((member) => member.user_id),
    ),
  ];

  const {
    data: profiles,
    error: profilesError,
  } = participantIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_path")
        .in("id", participantIds)
    : { data: [], error: null };

  if (profilesError) {
    console.error(
      "Conversation profiles query failed:",
      profilesError,
    );

    throw new Error("Could not load conversation profiles.");
  }

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [
      profile.id,
      profile,
    ]),
  );


  // ========================================
  // 9. RESOLVE CONVERSATION IDENTITY
  // ========================================

  const otherProfiles = (profiles ?? []).filter(
    (profile) => profile.id !== user.id,
  );

  const directProfile =
    conversation.type === "direct"
      ? otherProfiles[0]
      : null;

  const conversationTitle =
    conversation.type === "group"
      ? conversation.title ?? "Group conversation"
      : directProfile?.display_name ||
        (directProfile?.username
          ? `@${directProfile.username}`
          : "Unknown user");

  const conversationSubtitle =
    conversation.type === "group"
      ? `${participantIds.length} members`
      : directProfile?.username
        ? `@${directProfile.username}`
        : "Direct conversation";


  // ========================================
  // 10. RESOLVE AVATARS
  // ========================================

  const avatarPaths = [
    conversation.avatar_path,
    ...(profiles ?? []).map(
      (profile) => profile.avatar_path,
    ),
  ];

  const uniqueAvatarPaths = [
    ...new Set(
      avatarPaths.filter(
        (path): path is string => Boolean(path),
      ),
    ),
  ];

  const avatarEntries = await Promise.all(
    uniqueAvatarPaths.map(async (path) => [
      path,
      await getAvatarUrl(supabase, path),
    ] as const),
  );

  const avatarUrlMap = new Map(avatarEntries);

  const conversationAvatarUrl =
    conversation.avatar_path
      ? avatarUrlMap.get(conversation.avatar_path) ?? null
      : directProfile?.avatar_path
        ? avatarUrlMap.get(directProfile.avatar_path) ?? null
        : null;


  // ========================================
  // 11. LOAD RECENT MESSAGES
  // ========================================

  const {
    data: messages,
    error: messagesError,
  } = await supabase
    .from("messages")
    .select(
      "id, conversation_id, sender_id, body, message_type, created_at, edited_at, deleted_at",
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (messagesError) {
    console.error(
      "Conversation messages query failed:",
      messagesError,
    );

    throw new Error("Could not load conversation messages.");
  }

  const orderedMessages = [
    ...(messages ?? []),
  ].reverse();


  // ========================================
  // 12. RENDER CONVERSATION
  // ========================================

  return (
    <section className="mx-auto flex min-h-[calc(100vh-150px)] w-full max-w-5xl flex-col p-3 sm:p-5 lg:p-8">

      {/* Conversation header */}

      <header className="app-surface flex items-center gap-3 p-4">

        <Link
          href="/chats"
          aria-label="Back to chats"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <span aria-hidden="true">←</span>
        </Link>

        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">

          {conversationAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={conversationAvatarUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : conversation.type === "group" ? (
            <span aria-hidden="true">👥</span>
          ) : (
            (conversationTitle.trim()[0] ?? "?").toUpperCase()
          )}

        </div>

        <div className="min-w-0 flex-1">

          <h1 className="truncate font-semibold text-foreground">
            {conversationTitle}
          </h1>

          <p className="truncate text-xs text-muted-foreground">
            {conversationSubtitle}
          </p>

        </div>

      </header>


      {/* Message history */}

      <div className="mt-4 flex-1 rounded-2xl border border-border bg-surface/60 p-3 sm:p-5">

        {orderedMessages.length === 0 ? (

          <div className="flex min-h-[360px] flex-col items-center justify-center text-center">

            <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <span className="text-2xl" aria-hidden="true">
                ✉
              </span>
            </div>

            <h2 className="mt-5 font-semibold">
              This is the beginning
            </h2>

            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              Your messages will appear here when the conversation begins.
            </p>

          </div>

        ) : (

          <div className="space-y-4">

            {orderedMessages.map((message, index) => {

              const isOwnMessage =
                message.sender_id === user.id;

              const senderProfile = profileMap.get(
                message.sender_id,
              );

              const senderName =
                senderProfile?.display_name ||
                senderProfile?.username ||
                "Member";

              const previousMessage =
                orderedMessages[index - 1];

              const showDate =
                !previousMessage ||
                new Date(previousMessage.created_at)
                  .toDateString() !==
                  new Date(message.created_at)
                    .toDateString();

              const messageText = message.deleted_at
                ? "This message was deleted"
                : message.body ??
                  (message.message_type === "image"
                    ? "Photo"
                    : message.message_type === "video"
                      ? "Video"
                      : message.message_type === "audio"
                        ? "Voice message"
                        : message.message_type === "file"
                          ? "File attachment"
                          : message.message_type === "system"
                            ? "Conversation update"
                            : "Message");

              return (

                <div key={message.id}>

                  {showDate && (
                    <div className="my-5 flex justify-center">

                      <span className="rounded-full bg-surface-muted px-3 py-1 text-[11px] text-muted-foreground">
                        {formatConversationDate(
                          message.created_at,
                        )}
                      </span>

                    </div>
                  )}

                  <div
                    className={[
                      "flex",
                      isOwnMessage
                        ? "justify-end"
                        : "justify-start",
                    ].join(" ")}
                  >

                    <div
                      className={[
                        "max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[70%]",
                        isOwnMessage
                          ? "rounded-br-md bg-chat-outgoing text-chat-outgoing-foreground"
                          : "rounded-bl-md bg-chat-incoming text-chat-incoming-foreground border border-border",
                      ].join(" ")}
                    >

                      {conversation.type === "group" &&
                        !isOwnMessage && (
                          <p className="mb-1 text-[11px] font-semibold text-primary">
                            {senderName}
                          </p>
                        )}

                      <p
                        className={[
                          "whitespace-pre-wrap break-words text-sm",
                          message.deleted_at
                            ? "italic opacity-60"
                            : "",
                        ].join(" ")}
                      >
                        {messageText}
                      </p>

                      <div className="mt-1 flex items-center justify-end gap-2">

                        {message.edited_at &&
                          !message.deleted_at && (
                            <span className="text-[10px] opacity-60">
                              Edited
                            </span>
                          )}

                        <time
                          dateTime={message.created_at}
                          className="text-[10px] opacity-60"
                        >
                          {formatMessageTime(
                            message.created_at,
                          )}
                        </time>

                      </div>

                    </div>

                  </div>

                </div>

              );
            })}

          </div>

        )}

      </div>


      {/* Messaging component will be connected in File #41 */}

      <p className="mt-3 text-center text-xs text-muted-foreground">
        The interactive message composer and live updates will be connected in the next messaging component.
      </p>

    </section>
  );
}
