/* ==========================================
   ELORA — SHARED APPLICATION TYPES
   File #22
   ========================================== */

import type { ThemeId } from "@/lib/appearance";

// ==========================================
// 1. JSON TYPE
// ==========================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// ==========================================
// 2. DATABASE TABLE TYPE HELPER
// ==========================================

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

// ==========================================
// 3. SHARED ENUMS / UNIONS
// ==========================================

export type ConversationType = "direct" | "group" | "ai";

export type ConversationRole = "owner" | "admin" | "member";

export type MessageType =
  "text" | "image" | "video" | "audio" | "file" | "system" | "ai";

export type FriendRequestStatus =
  "pending" | "accepted" | "rejected" | "cancelled";

export type StoryType = "text" | "image" | "video";

export type StoryAudience = "everyone" | "friends" | "close_friends";

export type CallType = "audio" | "video";

export type CallStatus =
  | "initiated"
  | "ringing"
  | "active"
  | "ended"
  | "missed"
  | "rejected"
  | "failed";

export type NotificationType =
  | "message"
  | "call"
  | "missed_call"
  | "friend_request"
  | "group_invite"
  | "story";

// ==========================================
// 4. DATABASE ROW TYPES
// ==========================================

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  about: string | null;
  avatar_path: string | null;
  banner_path: string | null;
  created_at: string;
  updated_at: string;
};

export type UserPreferences = {
  user_id: string;
  theme_id: string | null;
  reduced_motion: boolean;
  animations_enabled: boolean;
  online_status_visibility: string;
  last_seen_visibility: string;
  read_receipts_enabled: boolean;
  story_default_audience: StoryAudience;
  created_at: string;
  updated_at: string;
};

export type UserBlock = {
  blocker_id: string;
  blocked_id: string;
  created_at: string;
};

export type FriendRequest = {
  id: string;
  sender_id: string;
  recipient_id: string;
  status: FriendRequestStatus;
  created_at: string;
  updated_at: string;
};

export type Friendship = {
  user_low: string;
  user_high: string;
  created_at: string;
};

export type Conversation = {
  id: string;
  type: ConversationType;
  title: string | null;
  description: string | null;
  avatar_path: string | null;
  created_by: string;
  last_message_at: string | null;
  ai_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ConversationMember = {
  conversation_id: string;
  user_id: string;
  role: ConversationRole;
  joined_at: string;
  last_read_at: string | null;
  archived_at: string | null;
  pinned_at: string | null;
  muted_until: string | null;
};

export type ConversationSettings = {
  conversation_id: string;
  user_id: string;
  private_nickname: string | null;
  wallpaper_id: string | null;
  custom_background_color: string | null;
  custom_outgoing_bubble_color: string | null;
  custom_incoming_bubble_color: string | null;
  notifications_muted: boolean;
  notification_sound_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  request_id: string | null;
  message_type: MessageType;
  reply_to_message_id: string | null;
  forwarded_from_message_id: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};


export type MessageAttachment = {
  id: string;
  message_id: string;
  uploaded_by: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  created_at: string;
};

export type MessageReceipt = {
  message_id: string;
  user_id: string;
  delivered_at: string | null;
  read_at: string | null;
};

export type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type Story = {
  id: string;
  author_id: string;
  media_path: string | null;
  text_content: string | null;
  story_type: StoryType;
  audience: StoryAudience;
  created_at: string;
  expires_at: string;
};

export type StoryView = {
  story_id: string;
  viewer_id: string;
  viewed_at: string;
};

export type AppNotificationRecord = {
  id: string;
  user_id: string;
  actor_id: string | null;
  notification_type: NotificationType;
  title: string;
  description: string | null;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type Call = {
  id: string;
  conversation_id: string | null;
  initiated_by: string;
  call_type: CallType;
  status: CallStatus;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};

export type CallParticipant = {
  call_id: string;
  user_id: string;
  joined_at: string | null;
  left_at: string | null;
};

export type PushSubscription = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
  created_at: string;
  updated_at: string;
};

// ==========================================
// 5. SUPABASE DATABASE TYPE
// ==========================================

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile>;
      user_preferences: Table<UserPreferences>;
      user_blocks: Table<UserBlock>;
      friend_requests: Table<FriendRequest>;
      friendships: Table<Friendship>;
      conversations: Table<Conversation>;
      conversation_members: Table<ConversationMember>;
      conversation_settings: Table<ConversationSettings>;
      messages: Table<Message>;
      message_attachments: Table<MessageAttachment>;
      message_receipts: Table<MessageReceipt>;
      message_reactions: Table<MessageReaction>;
      stories: Table<Story>;
      story_views: Table<StoryView>;
      notifications: Table<AppNotificationRecord>;
      calls: Table<Call>;
      call_participants: Table<CallParticipant>;
      push_subscriptions: Table<PushSubscription>;
    };

    Views: Record<string, never>;

    Functions: {
      get_chat_list_summaries: {
        Args: Record<PropertyKey, never>;
        Returns: {
          conversation_id: string;
          last_read_at: string | null;
          pinned_at: string | null;
          latest_message_id: string | null;
          latest_sender_id: string | null;
          latest_body: string | null;
          latest_message_type: MessageType | null;
          latest_created_at: string | null;
          latest_deleted_at: string | null;
          unread_count: number;
        }[];
      };
    };

    Enums: Record<string, never>;

    CompositeTypes: Record<string, never>;
  };
};

// ==========================================
// 6. COMMON APPLICATION TYPES
// ==========================================

export type AuthUserId = string;

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface PaginationParams {
  limit: number;
  cursor?: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface UserSummary {
  id: string;
  username: string | null;
  displayName: string;
  avatarPath: string | null;
}

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  title: string | null;
  avatarPath: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface MessageSummary {
  id: string;
  conversationId: string;
  senderId: string;
  body: string | null;
  messageType: MessageType;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

// ==========================================
// 7. APPEARANCE TYPE RE-EXPORT
// ==========================================

export type { ThemeId };
