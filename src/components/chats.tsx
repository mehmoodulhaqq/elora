"use client";

/* ==========================================
   ELORA — CHATS COMPONENT
   File #38
   Rose Editorial redesign
   Elora AI integration
   ========================================== */

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
  UserRound,
  UserPlus,
} from "lucide-react";

import {
  createDirectConversationAction,
  searchUsersAction,
  sendFriendRequestAction,
  type SocialProfile,
} from "@/app/actions/social";
import { createClient } from "@/lib/supabase/client";

export interface ChatListItem {
  id: string;
  type: "direct" | "group" | "ai";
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
type SearchTab = "chats" | "people";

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
      href={conversation.type === "ai" ? `/chats/ai?conversationId=${conversation.id}` : `/chats/${conversation.id}`}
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
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [searchTab, setSearchTab] = useState<SearchTab>("chats");
  const [people, setPeople] = useState<SocialProfile[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [messageResults, setMessageResults] = useState<{ id: string; conversation_id: string; body: string | null }[]>([]);
  const [messageLoading, setMessageLoading] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<SocialProfile | null>(null);
  const [personNotice, setPersonNotice] = useState<string | null>(null);
  const [personError, setPersonError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<ChatFilter>("all");

  const normalizedSearch = search.trim().toLowerCase();

  useEffect(() => {
    let cancelled = false;
    if (searchTab !== "people" || normalizedSearch.length < 2) return;
    const timeout = setTimeout(async () => {
      setPeopleLoading(true);
      try {
        const result = await searchUsersAction(search.trim());
        if (!cancelled) setPeople(result.success ? (result.data ?? []) : []);
      } catch {
        if (!cancelled) setPeople([]);
      } finally {
        if (!cancelled) setPeopleLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [normalizedSearch, search, searchTab]);

  useEffect(() => {
    let cancelled = false;
    if (searchTab !== "chats" || normalizedSearch.length < 2 || conversations.length === 0) return;
    const timeout = setTimeout(async () => {
      setMessageLoading(true);
      const supabase = createClient();
      const safeQuery = search.trim().replace(/[,%()]/g, " ");
      try {
        const { data } = await supabase
          .from("messages")
          .select("id, conversation_id, body")
          .in("conversation_id", conversations.map((conversation) => conversation.id))
          .is("deleted_at", null)
          .ilike("body", `%${safeQuery}%`)
          .order("created_at", { ascending: false })
          .limit(20);
        if (!cancelled) setMessageResults(data ?? []);
      } catch {
        if (!cancelled) setMessageResults([]);
      } finally {
        if (!cancelled) setMessageLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [conversations, normalizedSearch, search, searchTab]);

  function openPerson(person: SocialProfile) {
    setSelectedPerson(person);
    setPersonNotice(null);
    setPersonError(null);
  }

  function sendPersonRequest() {
    if (!selectedPerson) return;
    startTransition(async () => {
      const result = await sendFriendRequestAction(selectedPerson.id);
      if (result.success) setPersonNotice("Friend request sent.");
      else setPersonError(result.error ?? "The friend request could not be sent.");
    });
  }

  function messagePerson() {
    if (!selectedPerson) return;
    startTransition(async () => {
      const result = await createDirectConversationAction(selectedPerson.id);
      if (result.success && result.data) router.push(`/chats/${result.data.conversationId}`);
      else setPersonError(result.error ?? "The conversation could not be opened.");
    });
  }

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

  const matchingMessageResults = messageResults.filter((message) =>
    conversations.some((conversation) => conversation.id === message.conversation_id),
  );
  const visibleCount = searchTab === "people"
    ? people.length
    : filteredConversations.length + (showEloraAI ? 1 : 0) + matchingMessageResults.length;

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
            onChange={(event) => {
              setSearch(event.target.value);
              setPeople([]);
              setMessageResults([]);
              setPeopleLoading(false);
              setMessageLoading(false);
            }}
            placeholder={searchTab === "chats" ? "Search chats and messages" : "Search people by name or username"}
            aria-label={searchTab === "chats" ? "Search chats and messages" : "Search people"}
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
          <div className="flex items-center gap-1 rounded-full bg-surface-muted/75 p-1" role="tablist" aria-label="Search category">
            {(["chats", "people"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={searchTab === tab}
                onClick={() => {
                  setSearchTab(tab);
                  setPeople([]);
                  setMessageResults([]);
                  setPeopleLoading(false);
                  setMessageLoading(false);
                }}
                className={`min-h-9 rounded-full px-4 text-xs font-semibold capitalize transition ${searchTab === tab ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                {tab === "chats" ? "Chats" : "People"}
              </button>
            ))}
          </div>

          {searchTab === "chats" && <>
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
          </>}
        </div>
      </section>

      {/* CONVERSATION LIST */}

      <section className="mt-7 sm:mt-8">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-[13px] font-semibold tracking-tight text-foreground sm:text-sm">
              {searchTab === "chats" ? "Recent conversations" : "People"}
            </h2>

            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {searchTab === "chats" ? "Your latest messages, all in one place" : "Find people on Elora"}
            </p>
          </div>

          {searchTab === "chats" && pinnedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-surface/70 px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground">
              <Pin size={11} strokeWidth={1.8} aria-hidden="true" />
              {pinnedCount} pinned
            </span>
          )}
        </div>

        {searchTab === "people" ? (
          <div className="app-surface overflow-hidden rounded-[24px] p-2 shadow-sm shadow-foreground/[0.025] sm:rounded-[26px] sm:p-3">
            {normalizedSearch.length < 2 ? (
              <EmptyState title="Find people on Elora" description="Search by display name or username to view a profile." searching />
            ) : peopleLoading ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Searching people…</p>
            ) : people.length ? (
              <div className="divide-y divide-border/70">
                {people.map((person) => (
                  <button key={person.id} type="button" onClick={() => openPerson(person)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-primary/[0.045]">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound size={20} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">{person.displayName}</span>
                      {person.username && <span className="mt-0.5 block truncate text-xs text-muted-foreground">@{person.username}</span>}
                    </span>
                    <ArrowUpRight size={16} className="text-muted-foreground" aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="No people found" description="Try another name or username." searching />
            )}
          </div>
        ) : visibleCount > 0 ? (
          <div className="app-surface overflow-hidden rounded-[24px] p-1.5 shadow-sm shadow-foreground/[0.025] sm:rounded-[26px] sm:p-2">
            <div className="divide-y divide-border/70">
              {showEloraAI && <EloraAIRow />}

              {filteredConversations.map((conversation) => (
                <ChatRow key={conversation.id} conversation={conversation} />
              ))}
              {matchingMessageResults.map((message) => {
                const conversation = conversations.find((item) => item.id === message.conversation_id);
                if (!conversation) return null;
                return <Link key={`message-${message.id}`} href={`/chats/${conversation.id}`} className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-primary/[0.045]">
                  <MessageSquareText size={18} className="shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-foreground">Message in {conversation.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{message.body}</span></span>
                  <ArrowUpRight size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>;
              })}
            </div>
          </div>
        ) : (
          <div className="app-surface overflow-hidden rounded-[24px] shadow-sm shadow-foreground/[0.025] sm:rounded-[26px]">
            <EmptyState
              title={
                messageLoading ? "Searching messages…" : conversations.length === 0
                  ? "No matching assistant"
                  : "No conversations found"
              }
              description={
                messageLoading ? "Looking through messages in your conversations." : conversations.length === 0
                  ? "Try searching for Elora AI to find your assistant."
                  : "Try a different name or message, or switch to another filter."
              }
              searching={Boolean(normalizedSearch)}
            />
          </div>
        )}
      </section>

      {selectedPerson && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="presentation" onClick={() => setSelectedPerson(null)}>
        <section role="dialog" aria-modal="true" aria-labelledby="person-profile-title" onClick={(event) => event.stopPropagation()} className="app-surface w-full max-w-sm rounded-3xl p-6 shadow-xl">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound size={28} aria-hidden="true" /></div>
          <h2 id="person-profile-title" className="mt-4 text-center text-lg font-semibold">{selectedPerson.displayName}</h2>
          {selectedPerson.username && <p className="mt-1 text-center text-sm text-muted-foreground">@{selectedPerson.username}</p>}
          {personNotice && <p role="status" className="mt-4 text-center text-sm text-emerald-600">{personNotice}</p>}
          {personError && <p role="alert" className="mt-4 text-center text-sm text-destructive">{personError}</p>}
          <div className="mt-6 grid grid-cols-2 gap-2">
            <button type="button" disabled={isPending || Boolean(personNotice)} onClick={sendPersonRequest} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border text-xs font-semibold disabled:opacity-50"><UserPlus size={15} aria-hidden="true" />Add friend</button>
            <button type="button" disabled={isPending} onClick={messagePerson} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-50"><MessageCircle size={15} aria-hidden="true" />Message</button>
          </div>
          <button type="button" onClick={() => setSelectedPerson(null)} className="mt-3 h-9 w-full rounded-xl text-xs font-medium text-muted-foreground hover:bg-surface-muted">Close</button>
        </section>
      </div>}

      <span className="sr-only">Current account: {currentUserId}</span>
    </main>
  );
}
