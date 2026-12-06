"use client";

/* ==========================================
   ELORA — CHATS COMPONENT
   File #38
   Rose Editorial redesign
   Elora AI integration
   ========================================== */

import { useMemo, useState } from "react";
import Link from "next/link";

import {
  MessageCircle,
  Search,
  UsersRound,
  Pin,
  X,
  Inbox,
  MessageSquareText,
  Filter,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

export interface ChatListItem {
  id: string;
  type: "direct" | "group";
  title: string;
  username: string | null;
  avatarUrl: string | null;
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
  pinned: boolean;
  memberCount: number;
}

type ChatFilter = "all" | "unread" | "groups";

interface ChatsProps {
  currentUserId: string;
  conversations: ChatListItem[];
}

// HELPERS

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return "?";

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function formatChatTime(value: string | null): string {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  if (isYesterday) return "Yesterday";

  if (date.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "short",
    }).format(date);
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// AVATAR

function ChatAvatar({
  name,
  imageUrl,
  group,
}: {
  name: string;
  imageUrl: string | null;
  group: boolean;
}) {
  return (
    <div className="relative flex size-[54px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/10 bg-primary/10 text-sm font-semibold text-primary shadow-sm">
      {imageUrl ? (
        // Private Supabase signed URLs are intentionally rendered with img.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="size-full object-cover" />
      ) : group ? (
        <UsersRound size={22} strokeWidth={1.8} aria-hidden="true" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

// ELORA AI ROW

function EloraAIRow() {
  return (
    <Link
      href="/chats/ai"
      aria-label="Open conversation with Elora AI"
      className="group relative flex min-w-0 items-center gap-3.5 rounded-2xl border border-primary/15 bg-primary/[0.045] px-3 py-3.5 transition-all duration-200 hover:border-primary/30 hover:bg-primary/[0.075] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-4 sm:px-4"
    >
      <div className="relative flex size-[54px] shrink-0 items-center justify-center rounded-full border border-primary/20 bg-gradient-to-br from-primary/20 via-primary/10 to-secondary text-primary shadow-sm">
        <Sparkles size={24} strokeWidth={1.8} aria-hidden="true" />

        <span
          className="absolute bottom-0 right-0 size-3.5 rounded-full border-[2.5px] border-surface bg-emerald-500"
          aria-label="Available"
          title="Available"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground sm:text-[15px]">
              Elora AI
            </p>

            <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-primary">
              AI
            </span>
          </div>

          <ArrowUpRight
            size={16}
            strokeWidth={1.8}
            className="shrink-0 text-primary/65 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </div>

        <p className="mt-1.5 truncate text-[12px] leading-5 text-muted-foreground sm:text-[13px]">
          Your intelligent assistant · Ask me anything
        </p>
      </div>
    </Link>
  );
}

// CHAT ROW

function ChatRow({ conversation }: { conversation: ChatListItem }) {
  const hasUnread = conversation.unreadCount > 0;

  return (
    <Link
      href={`/chats/${conversation.id}`}
      aria-label={`Open conversation with ${conversation.title}`}
      className="group relative flex min-w-0 items-center gap-3.5 rounded-2xl px-3 py-3.5 transition-all duration-200 hover:bg-primary/[0.045] focus-visible:bg-primary/[0.06] sm:gap-4 sm:px-4"
    >
      <ChatAvatar
        name={conversation.title}
        imageUrl={conversation.avatarUrl}
        group={conversation.type === "group"}
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <p
              className={[
                "truncate text-[14px] tracking-[-0.01em] text-foreground sm:text-[15px]",
                hasUnread ? "font-semibold" : "font-medium",
              ].join(" ")}
            >
              {conversation.title}
            </p>

            {conversation.pinned && (
              <span
                className="inline-flex shrink-0 items-center text-muted-foreground/75"
                title="Pinned conversation"
              >
                <Pin size={13} strokeWidth={1.8} aria-hidden="true" />
              </span>
            )}
          </div>

          <span
            className={[
              "shrink-0 text-[11px] tabular-nums",
              hasUnread
                ? "font-semibold text-primary"
                : "text-muted-foreground",
            ].join(" ")}
          >
            {formatChatTime(conversation.lastMessageAt)}
          </span>
        </div>

        <div className="mt-1.5 flex min-w-0 items-center justify-between gap-3">
          <p
            className={[
              "min-w-0 truncate text-[12px] leading-5 sm:text-[13px]",
              hasUnread
                ? "font-medium text-foreground/85"
                : "text-muted-foreground",
            ].join(" ")}
          >
            {conversation.lastMessage}
          </p>

          {hasUnread && (
            <span className="inline-flex min-h-[21px] min-w-[21px] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold tabular-nums text-primary-foreground shadow-sm shadow-primary/15">
              {conversation.unreadCount > 99
                ? "99+"
                : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

// EMPTY STATE

function EmptyState({
  title,
  description,
  searching,
}: {
  title: string;
  description: string;
  searching?: boolean;
}) {
  const Icon = searching ? Search : MessageCircle;

  return (
    <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-14 text-center sm:min-h-[340px]">
      <div className="relative flex size-[68px] items-center justify-center rounded-[22px] border border-primary/10 bg-primary/[0.07] text-primary">
        <Icon size={28} strokeWidth={1.7} aria-hidden="true" />
        <span className="absolute -right-1 -top-1 size-3 rounded-full border-[3px] border-surface bg-primary/70" />
      </div>

      <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-foreground">
        {title}
      </h3>

      <p className="mt-2 max-w-[290px] text-[13px] leading-6 text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

// CHATS

export default function Chats({ currentUserId, conversations }: ChatsProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ChatFilter>("all");

  const normalizedSearch = search.trim().toLowerCase();

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) => {
      const matchesSearch =
        !normalizedSearch ||
        conversation.title.toLowerCase().includes(normalizedSearch) ||
        conversation.username?.toLowerCase().includes(normalizedSearch) ||
        conversation.lastMessage.toLowerCase().includes(normalizedSearch);

      const matchesFilter =
        filter === "all" ||
        (filter === "unread" && conversation.unreadCount > 0) ||
        (filter === "groups" && conversation.type === "group");

      return matchesSearch && matchesFilter;
    });
  }, [conversations, filter, normalizedSearch]);

  // Elora AI is always available in the All chats view.
  // It can also be found by searching for "Elora" or "AI".
  const matchesAiSearch =
    !normalizedSearch ||
    "elora ai your intelligent assistant ask me anything"
      .toLowerCase()
      .includes(normalizedSearch);

  const showEloraAI = filter === "all" && matchesAiSearch;

  const unreadTotal = conversations.reduce(
    (total, conversation) => total + conversation.unreadCount,
    0,
  );

  const filters: {
    id: ChatFilter;
    label: string;
    icon: typeof MessageSquareText;
  }[] = [
    { id: "all", label: "All chats", icon: MessageSquareText },
    { id: "unread", label: "Unread", icon: Inbox },
    { id: "groups", label: "Groups", icon: UsersRound },
  ];

  const pinnedCount = conversations.filter(
    (conversation) => conversation.pinned,
  ).length;

  const visibleCount =
    filteredConversations.length + (showEloraAI ? 1 : 0);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-8 pt-5 sm:px-6 sm:pb-10 sm:pt-8 lg:px-8">
      {/* PAGE HEADING */}

      <header className="mb-7 flex items-end justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary sm:text-[11px]">
            Your space
          </p>

          <h1 className="text-[30px] font-bold leading-tight tracking-[-0.055em] text-foreground sm:text-[36px]">
            Chats
          </h1>

          <p className="mt-2 text-[13px] leading-5 text-muted-foreground sm:text-sm">
            Pick up where your conversations left off.
          </p>
        </div>

        <div className="mb-1 hidden size-[54px] shrink-0 items-center justify-center rounded-[18px] border border-primary/10 bg-primary/[0.08] text-primary sm:flex">
          <MessageCircle size={24} strokeWidth={1.7} aria-hidden="true" />
        </div>
      </header>

      {/* SEARCH AND FILTERS */}

      <section className="app-surface rounded-[24px] p-3.5 shadow-sm shadow-foreground/[0.025] sm:rounded-[26px] sm:p-5">
        <div className="relative">
          <Search
            size={18}
            strokeWidth={1.8}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your conversations"
            aria-label="Search conversations"
            className="h-[50px] w-full rounded-[15px] border border-input/80 bg-background/80 pl-11 pr-11 text-[13px] text-foreground outline-none transition placeholder:text-muted-foreground/75 hover:border-primary/35 focus:border-primary focus:ring-4 focus:ring-primary/10 sm:h-[54px] sm:text-sm"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              <X size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter conversations"
          >
            {filters.map((item) => {
              const active = filter === item.id;
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={[
                    "inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-[11px] font-semibold transition-all sm:min-h-10 sm:px-4 sm:text-xs",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                      : "bg-surface-muted/75 text-muted-foreground hover:bg-primary/10 hover:text-primary",
                  ].join(" ")}
                >
                  <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
                  {item.label}

                  {item.id === "unread" && unreadTotal > 0 && (
                    <span
                      className={[
                        "ml-0.5 min-w-[17px] rounded-full px-1 py-0.5 text-center text-[9px] tabular-nums",
                        active
                          ? "bg-white/20 text-white"
                          : "bg-primary/10 text-primary",
                      ].join(" ")}
                    >
                      {unreadTotal > 99 ? "99+" : unreadTotal}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Filter size={13} strokeWidth={1.8} aria-hidden="true" />
            <span>
              {visibleCount}{" "}
              {visibleCount === 1 ? "conversation" : "conversations"}
            </span>
          </div>
        </div>
      </section>

      {/* CONVERSATION LIST */}

      <section className="mt-7 sm:mt-8">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-[13px] font-semibold tracking-tight text-foreground sm:text-sm">
              Recent conversations
            </h2>

            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Your latest messages, all in one place
            </p>
          </div>

          {pinnedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-surface/70 px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground">
              <Pin size={11} strokeWidth={1.8} aria-hidden="true" />
              {pinnedCount} pinned
            </span>
          )}
        </div>

        {visibleCount > 0 ? (
          <div className="app-surface overflow-hidden rounded-[24px] p-1.5 shadow-sm shadow-foreground/[0.025] sm:rounded-[26px] sm:p-2">
            <div className="divide-y divide-border/70">
              {showEloraAI && <EloraAIRow />}

              {filteredConversations.map((conversation) => (
                <ChatRow key={conversation.id} conversation={conversation} />
              ))}
            </div>
          </div>
        ) : (
          <div className="app-surface overflow-hidden rounded-[24px] shadow-sm shadow-foreground/[0.025] sm:rounded-[26px]">
            <EmptyState
              title={
                conversations.length === 0
                  ? "No matching assistant"
                  : "No conversations found"
              }
              description={
                conversations.length === 0
                  ? "Try searching for Elora AI to find your assistant."
                  : "Try a different name or message, or switch to another filter."
              }
              searching={Boolean(normalizedSearch)}
            />
          </div>
        )}
      </section>

      <span className="sr-only">Current account: {currentUserId}</span>
    </main>
  );
}