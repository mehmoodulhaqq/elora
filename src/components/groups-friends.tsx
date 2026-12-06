"use client";

/* ==========================================
   ELORA — GROUPS & FRIENDS COMPONENT
   File #45
   ========================================== */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  MessageCircle,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import {
  createDirectConversationAction,
  createGroupConversationAction,
  respondToFriendRequestAction,
  searchUsersAction,
  sendFriendRequestAction,
  type IncomingFriendRequest,
  type SocialProfile,
} from "@/app/actions/social";

// ==========================================
// 1. PROPS
// ==========================================

interface GroupsFriendsProps {
  currentUserId: string;
  friends: SocialProfile[];
  incomingRequests: IncomingFriendRequest[];
}

// ==========================================
// 2. COMPONENT
// ==========================================

export default function GroupsFriends({
  currentUserId,
  friends,
  incomingRequests,
}: GroupsFriendsProps) {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SocialProfile[]>([]);
  const [visibleFriends, setVisibleFriends] = useState(friends);
  const [visibleRequests, setVisibleRequests] = useState(incomingRequests);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const [searching, setSearching] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // ========================================
  // 3. SEARCH PEOPLE
  // ========================================

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = query.trim();

    setSearchError(null);
    setSearchResults([]);

    if (value.length < 2) {
      setSearchError("Enter at least two characters to search.");
      return;
    }

    setSearching(true);

    try {
      const result = await searchUsersAction(value);

      if (!result.success || !result.data) {
        setSearchError(result.error ?? "People could not be found.");
        return;
      }

      setSearchResults(result.data);
    } catch {
      setSearchError("Search is temporarily unavailable.");
    } finally {
      setSearching(false);
    }
  }

  // ========================================
  // 4. SEND FRIEND REQUEST
  // ========================================

  function handleSendRequest(userId: string) {
    setError(null);
    setNotice(null);
    const person = searchResults.find((item) => item.id === userId);
    setSearchResults((current) => current.filter((item) => item.id !== userId));

    startTransition(async () => {
      const result = await sendFriendRequestAction(userId);

      if (!result.success) {
        if (person) {
          setSearchResults((current) => current.some((item) => item.id === person.id)
            ? current
            : [...current, person]);
        }
        setError(result.error ?? "The request could not be sent.");
        return;
      }

      setNotice("Friend request sent.");
    });
  }

  // ========================================
  // 5. RESPOND TO FRIEND REQUEST
  // ========================================

  function handleRespond(requestId: string, accept: boolean) {
    setError(null);
    setNotice(null);
    const request = visibleRequests.find((item) => item.id === requestId);
    setVisibleRequests((current) => current.filter((item) => item.id !== requestId));
    if (accept && request) {
      setVisibleFriends((current) => current.some((friend) => friend.id === request.profile.id)
        ? current
        : [...current, request.profile]);
    }

    startTransition(async () => {
      const result = await respondToFriendRequestAction(requestId, accept);

      if (!result.success) {
        if (request) {
          setVisibleRequests((current) => current.some((item) => item.id === request.id)
            ? current
            : [...current, request]);
          if (accept) {
            setVisibleFriends((current) => current.filter((friend) => friend.id !== request.profile.id));
          }
        }
        setError(result.error ?? "The friend request could not be updated.");
        return;
      }

      setNotice(
        accept ? "Friend request accepted." : "Friend request declined.",
      );

    });
  }

  // ========================================
  // 6. OPEN DIRECT CONVERSATION
  // ========================================

  function handleOpenConversation(userId: string) {
    setError(null);

    startTransition(async () => {
      const result = await createDirectConversationAction(userId);

      if (!result.success || !result.data) {
        setError(result.error ?? "The conversation could not be opened.");
        return;
      }

      router.push(`/chats/${result.data.conversationId}`);
    });
  }

  // ========================================
  // 7. TOGGLE GROUP MEMBER
  // ========================================

  function toggleGroupMember(userId: string) {
    setSelectedMembers((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );
  }

  // ========================================
  // 8. CREATE GROUP
  // ========================================

  async function handleCreateGroup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setNotice(null);

    if (groupName.trim().length < 2) {
      setError("Group name must contain at least two characters.");
      return;
    }

    if (selectedMembers.length < 1) {
      setError("Select at least one friend for your group.");
      return;
    }

    setCreatingGroup(true);

    try {
      const result = await createGroupConversationAction({
        title: groupName,
        description: groupDescription,
        memberIds: selectedMembers,
      });

      if (!result.success || !result.data) {
        setError(result.error ?? "The group could not be created.");
        return;
      }

      router.push(`/chats/${result.data.conversationId}`);
    } catch {
      setError("The group could not be created. Please try again.");
    } finally {
      setCreatingGroup(false);
    }
  }

  // ========================================
  // 9. RENDER
  // ========================================

  return (
    <div className="space-y-6">
      {/* Feedback */}

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {notice}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Incoming requests */}

      <section className="app-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Friend requests</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              People who want to connect with you
            </p>
          </div>

          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            {visibleRequests.length}
          </span>
        </div>

        {visibleRequests.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            You have no pending friend requests.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {visibleRequests.map((request) => (
              <div key={request.id} className="flex items-center gap-3 py-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {request.profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={request.profile.avatarUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    (request.profile.displayName[0] ?? "?").toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {request.profile.displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {request.profile.username
                      ? `@${request.profile.username}`
                      : "Elora member"}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRespond(request.id, true)}
                  aria-label="Accept friend request"
                  className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:opacity-85 disabled:opacity-50"
                >
                  <Check size={16} />
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRespond(request.id, false)}
                  aria-label="Decline friend request"
                  className="flex size-9 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground transition hover:text-destructive disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Find people */}

      <section className="app-surface p-5">
        <div className="mb-4">
          <h2 className="font-semibold">Find people</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Search Elora using a name or username
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people..."
              maxLength={50}
              className="h-11 w-full rounded-xl border border-input bg-surface-muted pl-10 pr-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
            />
          </div>

          <button
            type="submit"
            disabled={searching}
            className="flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:opacity-50"
          >
            <Search size={16} />
            Search
          </button>
        </form>

        {searchError && (
          <p className="mt-3 text-xs text-destructive">{searchError}</p>
        )}

        {searchResults.length > 0 && (
          <div className="mt-4 divide-y divide-border">
            {searchResults.map((person) => (
              <div key={person.id} className="flex items-center gap-3 py-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {person.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={person.avatarUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    (person.displayName[0] ?? "?").toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {person.displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {person.username ? `@${person.username}` : "Elora member"}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleSendRequest(person.id)}
                  className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground transition hover:opacity-80 disabled:opacity-50"
                >
                  <UserPlus size={15} />
                  Add
                </button>
              </div>
            ))}
          </div>
        )}

        {!searching &&
          query.trim().length >= 2 &&
          !searchError &&
          searchResults.length === 0 && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              No matching people found.
            </p>
          )}
      </section>

      {/* Friends */}

      <section className="app-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Your friends</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Start a conversation with a friend
            </p>
          </div>

          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            {visibleFriends.length}
          </span>
        </div>

        {visibleFriends.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Your friends will appear here when you connect with people.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {visibleFriends.map((friend) => (
              <div key={friend.id} className="flex items-center gap-3 py-3">
                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {friend.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={friend.avatarUrl}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    (friend.displayName[0] ?? "?").toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {friend.displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {friend.username ? `@${friend.username}` : "Elora member"}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isPending || friend.id === currentUserId}
                  onClick={() => handleOpenConversation(friend.id)}
                  aria-label={`Message ${friend.displayName}`}
                  className="flex size-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground transition hover:opacity-80 disabled:opacity-50"
                >
                  <MessageCircle size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create group */}

      <section className="app-surface p-5">
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-primary" />
            <h2 className="font-semibold">Create a group</h2>
          </div>

          <p className="mt-1 text-xs text-muted-foreground">
            Bring your friends together in one conversation
          </p>
        </div>

        {visibleFriends.length === 0 ? (
          <p className="rounded-xl bg-surface-muted p-4 text-sm text-muted-foreground">
            Add friends before creating a group conversation.
          </p>
        ) : (
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <input
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="Group name"
              maxLength={60}
              required
              className="h-11 w-full rounded-xl border border-input bg-surface-muted px-4 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
            />

            <textarea
              value={groupDescription}
              onChange={(event) => setGroupDescription(event.target.value)}
              placeholder="Group description (optional)"
              maxLength={200}
              rows={2}
              className="w-full resize-y rounded-xl border border-input bg-surface-muted px-4 py-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
            />

            <div>
              <p className="mb-2 text-xs font-semibold text-muted-foreground">
                Select members ({selectedMembers.length} selected)
              </p>

              <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {visibleFriends.map((friend) => (
                  <label
                    key={friend.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-surface-muted"
                  >
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(friend.id)}
                      onChange={() => toggleGroupMember(friend.id)}
                      className="size-4 accent-primary"
                    />

                    <span className="min-w-0 flex-1 truncate text-sm">
                      {friend.displayName}
                    </span>

                    <span className="truncate text-xs text-muted-foreground">
                      {friend.username ? `@${friend.username}` : ""}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingGroup || selectedMembers.length === 0}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              {creatingGroup ? "Creating group..." : "Create group"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
