"use client";

/* ==========================================
   ELORA — CHATS COMPONENT
   File #38
   ========================================== */

import { useMemo, useState } from "react";

import Link from "next/link";

import {
  MessageCircle,
  Search,
  Users,
  Inbox,
  Pin,
} from "lucide-react";


// ==========================================
// 1. TYPES
// ==========================================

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


// ==========================================
// 2. HELPERS
// ==========================================

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "?";
  }

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}


function formatChatTime(
  value: string | null,
): string {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();

  const isToday =
    date.toDateString() === now.toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const isYesterday =
    date.toDateString() === yesterday.toDateString();

  if (isToday) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  if (isYesterday) {
    return "Yesterday";
  }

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


// ==========================================
// 3. AVATAR
// ==========================================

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
    <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
      {imageUrl ? (
        // A normal img is intentional here because these are
        // private Supabase signed URLs, not static local assets.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="size-full object-cover"
        />
      ) : group ? (
        <Users size={21} />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}


// ==========================================
// 4. CHAT ROW
// ==========================================

function ChatRow({
  conversation,
}: {
  conversation: ChatListItem;
}) {
  const hasUnread = conversation.unreadCount > 0;

  return (
    <Link
      href={`/chats/${conversation.id}`}
      className="group flex min-w-0 items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted"
    >
      <ChatAvatar
        name={conversation.title}
        imageUrl={conversation.avatarUrl}
        group={conversation.type === "group"}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <p
              className={[
                "truncate text-sm",
                hasUnread
                  ? "font-semibold text-foreground"
                  : "font-medium text-foreground",
              ].join(" ")}
            >
              {conversation.title}
            </p>

            {conversation.pinned && (
              <Pin
                size={13}
                className="shrink-0 text-muted-foreground"
                aria-label="Pinned conversation"
              />
            )}
          </div>

          <span
            className={[
              "shrink-0 text-[11px]",
              hasUnread
                ? "font-medium text-primary"
                : "text-muted-foreground",
            ].join(" ")}
          >
            {formatChatTime(conversation.lastMessageAt)}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between gap-3">
          <p
            className={[
              "truncate text-xs",
              hasUnread
                ? "font-medium text-foreground"
                : "text-muted-foreground",
            ].join(" ")}
          >
            {conversation.lastMessage}
          </p>

          {hasUnread && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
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


// ==========================================
// 5. EMPTY STATE
// ==========================================

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <MessageCircle size={25} />
      </div>

      <h3 className="mt-5 font-semibold text-foreground">
        {title}
      </h3>

      <p className="mt-2 max-w-xs text-sm text-muted-foreground">
        {description}
      </p>
    </div>
  );
}


// ==========================================
// 6. CHATS
// ==========================================

export default function Chats({
  currentUserId,
  conversations,
}: ChatsProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ChatFilter>("all");

  const filteredConversations = useMemo(() => {
    const normalizedSearch = search
      .trim()
      .toLowerCase();

    return conversations.filter((conversation) => {
      const matchesSearch =
        !normalizedSearch ||
        conversation.title
          .toLowerCase()
          .includes(normalizedSearch) ||
        conversation.username
          ?.toLowerCase()
          .includes(normalizedSearch) ||
        conversation.lastMessage
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesFilter =
        filter === "all" ||
        (filter === "unread" &&
          conversation.unreadCount > 0) ||
        (filter === "groups" &&
          conversation.type === "group");

      return matchesSearch && matchesFilter;
    });
  }, [conversations, filter, search]);

  const unreadTotal = conversations.reduce(
    (total, conversation) =>
      total + conversation.unreadCount,
    0,
  );

  const filters: {
    id: ChatFilter;
    label: string;
  }[] = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "groups", label: "Groups" },
  ];

  return (
    <section className="mx-auto w-full max-w-4xl p-4 sm:p-6 lg:p-8">
      {/* Header */}

      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Chats
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Your conversations in one place
          </p>
        </div>

        <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
          <MessageCircle size={21} />
        </div>
      </div>


      {/* Search */}

      <div className="relative">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
        />

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search conversations..."
          aria-label="Search conversations"
          className="h-12 w-full rounded-xl border border-input bg-surface pl-11 pr-4 text-sm text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
        />
      </div>


      {/* Filters */}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {filters.map((item) => {
          const active = filter === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={active}
              className={[
                "rounded-full px-4 py-2 text-xs font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-muted text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {item.label}
              {item.id === "unread" && unreadTotal > 0 && (
                <span className="ml-2">
                  {unreadTotal > 99 ? "99+" : unreadTotal}
                </span>
              )}
            </button>
          );
        })}
      </div>


      {/* Conversation list */}

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Recent conversations
          </h2>

          <span className="text-xs text-muted-foreground">
            {filteredConversations.length} shown
          </span>
        </div>

        {filteredConversations.length > 0 ? (
          <div className="app-surface divide-y divide-border p-2">
            {filteredConversations.map((conversation) => (
              <ChatRow
                key={conversation.id}
                conversation={conversation}
              />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="app-surface">
            <EmptyState
              title="No conversations yet"
              description="When you start chatting with someone, your conversations will appear here."
            />
          </div>
        ) : (
          <div className="app-surface">
            <EmptyState
              title="No matching conversations"
              description="Try another search term or change the selected filter."
            />
          </div>
        )}
      </div>

      {/* Kept available for future chat-specific features. */}
      <span className="sr-only">
        Current account: {currentUserId}
      </span>
    </section>
  );
}