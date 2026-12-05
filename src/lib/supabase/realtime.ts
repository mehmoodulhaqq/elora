
/* ==========================================
   ELORA — SUPABASE REALTIME
   File #23
   ========================================== */

import type {
  RealtimeChannel,
  SupabaseClient,
} from "@supabase/supabase-js";

import type { Database } from "@/types";


// ==========================================
// 1. SHARED TYPES
// ==========================================

export type EloraSupabaseClient = SupabaseClient<Database>;

export type RealtimeTable =
  keyof Database["public"]["Tables"] & string;

export type RealtimeStatusHandler = (
  status: string,
  error?: Error,
) => void;

export type RealtimeChangeHandler = (
  payload: unknown,
) => void;


// ==========================================
// 2. GENERIC TABLE SUBSCRIPTION
// ==========================================

interface TableSubscriptionOptions {
  channelName: string;
  table: RealtimeTable;
  filter?: string;
  onChange: RealtimeChangeHandler;
  onStatusChange?: RealtimeStatusHandler;
}

export function subscribeToTableChanges(
  client: EloraSupabaseClient,
  options: TableSubscriptionOptions,
): RealtimeChannel {
  const {
    channelName,
    table,
    filter,
    onChange,
    onStatusChange,
  } = options;

  const channel = client.channel(channelName);

  channel.on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table,
      ...(filter ? { filter } : {}),
    },
    (payload) => {
      onChange(payload);
    },
  );

  channel.subscribe((status, error) => {
    onStatusChange?.(status, error);
  });

  return channel;
}


// ==========================================
// 3. CONVERSATION MESSAGES
// ==========================================

export function subscribeToConversationMessages(
  client: EloraSupabaseClient,
  conversationId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:conversation:${conversationId}:messages`,
    table: "messages",
    filter: `conversation_id=eq.${conversationId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 4. CONVERSATION MEMBERS
// ==========================================

export function subscribeToConversationMembers(
  client: EloraSupabaseClient,
  conversationId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:conversation:${conversationId}:members`,
    table: "conversation_members",
    filter: `conversation_id=eq.${conversationId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 5. MESSAGE ACTIVITY
// ==========================================

export function subscribeToMessageActivity(
  client: EloraSupabaseClient,
  messageId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  const channel = client.channel(
    `elora:message:${messageId}:activity`,
  );

  const messageFilter = `message_id=eq.${messageId}`;

  channel
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "message_receipts",
        filter: messageFilter,
      },
      (payload) => onChange(payload),
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "message_reactions",
        filter: messageFilter,
      },
      (payload) => onChange(payload),
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "message_attachments",
        filter: messageFilter,
      },
      (payload) => onChange(payload),
    )
    .subscribe((status, error) => {
      onStatusChange?.(status, error);
    });

  return channel;
}


// ==========================================
// 6. USER NOTIFICATIONS
// ==========================================

export function subscribeToUserNotifications(
  client: EloraSupabaseClient,
  userId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:user:${userId}:notifications`,
    table: "notifications",
    filter: `user_id=eq.${userId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 7. INCOMING FRIEND REQUESTS
// ==========================================

export function subscribeToIncomingFriendRequests(
  client: EloraSupabaseClient,
  userId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:user:${userId}:friend-requests`,
    table: "friend_requests",
    filter: `recipient_id=eq.${userId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 8. USER-INITIATED CALLS
// ==========================================

export function subscribeToUserCalls(
  client: EloraSupabaseClient,
  userId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:user:${userId}:calls`,
    table: "calls",
    filter: `initiated_by=eq.${userId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 9. USER STORIES
// ==========================================

export function subscribeToUserStories(
  client: EloraSupabaseClient,
  userId: string,
  onChange: RealtimeChangeHandler,
  onStatusChange?: RealtimeStatusHandler,
): RealtimeChannel {
  return subscribeToTableChanges(client, {
    channelName: `elora:user:${userId}:stories`,
    table: "stories",
    filter: `author_id=eq.${userId}`,
    onChange,
    onStatusChange,
  });
}


// ==========================================
// 10. UNSUBSCRIBE
// ==========================================

export async function unsubscribeFromRealtime(
  channel: RealtimeChannel | null | undefined,
): Promise<void> {
  if (!channel) {
    return;
  }

  await channel.unsubscribe();
}


// ==========================================
// 11. UNSUBSCRIBE MULTIPLE CHANNELS
// ==========================================

export async function unsubscribeFromAllRealtime(
  channels: readonly RealtimeChannel[],
): Promise<void> {
  await Promise.all(
    channels.map((channel) => channel.unsubscribe()),
  );
}
