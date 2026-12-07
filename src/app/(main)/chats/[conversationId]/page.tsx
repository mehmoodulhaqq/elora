
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  UsersRound,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import Messaging from "@/components/messaging";
import { getAuthContext } from "@/lib/supabase/auth";
import { createSignedStorageUrls, STORAGE_BUCKETS } from "@/lib/storage";
import { isValidUuid } from "@/lib/security";

interface ConversationPageProps {
  params: Promise<{ conversationId: string }>;
}

export default async function ConversationPage({
  params,
}: ConversationPageProps) {
  const { conversationId } = await params;

  if (!isValidUuid(conversationId)) notFound();

  const { supabase, user, error: authError } = await getAuthContext();

  if (authError || !user) redirect("/welcome");

  const { data: membership, error: membershipError } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) notFound();

  const [conversationResult, membersResult] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, type, title, description, avatar_path, created_by, created_at")
      .eq("id", conversationId)
      .maybeSingle(),
    supabase
      .from("conversation_members")
      .select("user_id, role, joined_at")
      .eq("conversation_id", conversationId),
  ]);

  const { data: conversation, error: conversationError } = conversationResult;
  const { data: members, error: membersError } = membersResult;

  if (conversationError || !conversation) notFound();

  if (membersError) {
    console.error("Conversation members query failed:", membersError);
    throw new Error("Could not load conversation participants.");
  }

  const participantIds = [
    ...new Set((members ?? []).map((member) => member.user_id)),
  ];

  const { data: profiles, error: profilesError } = participantIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_path")
        .in("id", participantIds)
    : { data: [], error: null };

  if (profilesError) {
    console.error("Conversation profiles query failed:", profilesError);
    throw new Error("Could not load conversation profiles.");
  }

  const otherProfiles = (profiles ?? []).filter(
    (profile) => profile.id !== user.id,
  );

  const directProfile =
    conversation.type === "direct" ? otherProfiles[0] : null;

  const conversationTitle =
    conversation.type === "group"
      ? conversation.title?.trim() || "Group conversation"
      : directProfile?.display_name?.trim() ||
        (directProfile?.username
          ? `@${directProfile.username}`
          : "Unknown user");

  const conversationSubtitle =
    conversation.type === "group"
      ? `${participantIds.length} members`
      : directProfile?.username
        ? `@${directProfile.username}`
        : "Direct conversation";

  const avatarPaths = [
    conversation.avatar_path,
    ...(profiles ?? []).map((profile) => profile.avatar_path),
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
      console.error("Conversation avatar URLs could not be created:", error);
    }
  }

  const conversationAvatarUrl = conversation.avatar_path
    ? avatarUrlMap.get(conversation.avatar_path) ?? null
    : directProfile?.avatar_path
      ? avatarUrlMap.get(directProfile.avatar_path) ?? null
      : null;

  const senderNames = Object.fromEntries(
    (profiles ?? []).map((profile) => [
      profile.id,
      profile.display_name?.trim() ||
        (profile.username ? `@${profile.username}` : "Member"),
    ]),
  );

  return (
    <main className="mx-auto flex h-[100dvh] min-h-0 w-full max-w-5xl flex-col overflow-hidden px-0 pb-0 pt-0 sm:h-auto sm:min-h-[calc(100dvh-7.5rem)] sm:px-5 sm:pb-4 sm:pt-5 lg:px-8 lg:pt-7">
      <header className="app-surface flex shrink-0 items-center gap-3 rounded-none border-x-0 border-t-0 border-b border-border/80 p-3 shadow-sm shadow-foreground/[0.025] sm:gap-4 sm:rounded-[24px] sm:border sm:p-4">
        <Link
          href="/chats"
          aria-label="Back to chats"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
        </Link>

        <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[17px] bg-primary/10 text-primary ring-1 ring-primary/10 sm:size-[52px]">
          {conversationAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={conversationAvatarUrl}
              alt=""
              className="size-full object-cover"
            />
          ) : conversation.type === "group" ? (
            <UsersRound size={22} strokeWidth={1.7} aria-hidden="true" />
          ) : (
            <span className="text-lg font-semibold">
              {(conversationTitle[0] ?? "?").toUpperCase()}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground sm:text-base">
            {conversationTitle}
          </h1>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {conversationSubtitle}
          </p>
        </div>

        <Link
          href="/chats/ai"
          title="Open Elora AI"
          aria-label="Ask Elora AI"
          className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/15 bg-primary/[0.07] px-3 text-primary transition hover:border-primary/30 hover:bg-primary/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3.5"
        >
          <Sparkles size={16} strokeWidth={1.9} aria-hidden="true" />
          <span className="hidden text-xs font-semibold sm:inline">
            Ask AI
          </span>
        </Link>

        <div
          className="hidden items-center gap-1.5 rounded-full border border-border/70 bg-surface-muted/70 px-3 py-2 text-[10px] font-medium text-muted-foreground sm:inline-flex"
          title="Only conversation members can access this chat"
        >
          <ShieldCheck size={13} strokeWidth={1.8} aria-hidden="true" />
          Private chat
        </div>
      </header>

      <Messaging
        key={conversationId}
        conversationId={conversationId}
        currentUserId={user.id}
        conversationType={conversation.type}
        senderNames={senderNames}
      />

      <p className="mt-3 hidden items-center justify-center gap-1.5 text-[10px] text-muted-foreground/80 sm:flex">
        <MessageCircle size={12} aria-hidden="true" />
        Messages are visible to members of this conversation
      </p>
    </main>
  );
}
