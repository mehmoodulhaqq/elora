
"use server";

/* ==========================================
   ELORA — SOCIAL SERVER ACTIONS
   File #46
   ========================================== */

import { randomUUID } from "node:crypto";

import { createClient } from "@/lib/supabase/server";
import { isValidUuid, normalizePlainText } from "@/lib/security";

import type { ActionResult, Profile } from "@/types";

// ==========================================
// 1. EXPORTED TYPES
// ==========================================

export interface SocialProfile {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export interface IncomingFriendRequest {
  id: string;
  profile: SocialProfile;
}

export interface CreateGroupInput {
  title: string;
  description?: string;
  memberIds: string[];
}

export interface ConversationCreated {
  conversationId: string;
}

// ==========================================
// 2. AUTHENTICATED USER
// ==========================================

async function getAuthenticatedUser() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("AUTH_REQUIRED");
  }

  return {
    supabase,
    user,
  };
}

async function logConversationInsertFailure(
  kind: "direct" | "group",
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  error: { code?: string; message: string },
) {
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const claims = data?.claims;
  let projectHost: string | null = null;

  try {
    projectHost =
      new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").host || null;
  } catch {
    // Keep diagnostics safe if the deployment URL is malformed.
  }

  console.error("Conversation insert RLS diagnostic:", {
    kind,
    authenticatedUserId: userId,
    jwtSubject: typeof claims?.sub === "string" ? claims.sub : null,
    jwtRole: typeof claims?.role === "string" ? claims.role : null,
    projectHost,
    claimsError: claimsError?.message ?? null,
    postgresCode: error.code ?? null,
    postgresMessage: error.message,
  });
}

// ==========================================
// 3. PROFILE MAPPER
// ==========================================

function mapProfile(profile: Profile): SocialProfile {
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.display_name || profile.username || "Elora member",
    avatarUrl: null,
  };
}

// ==========================================
// 4. SEARCH USERS
// ==========================================

export async function searchUsersAction(
  query: string,
): Promise<ActionResult<SocialProfile[]>> {
  if (typeof query !== "string") {
    return {
      success: false,
      error: "Search query is invalid.",
    };
  }

  const normalizedQuery = normalizePlainText(query, 50).replace(/^@+/, "");

  if (normalizedQuery.length < 2) {
    return {
      success: false,
      error: "Enter at least two characters to search.",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    const { data: profiles, error: searchError } = await supabase
      .from("profiles")
      .select(
        "id, username, display_name, about, avatar_path, banner_path, created_at, updated_at",
      )
      .or(
        `username.ilike.%${normalizedQuery}%,display_name.ilike.%${normalizedQuery}%`,
      )
      .neq("id", user.id)
      .limit(30);

    if (searchError) {
      console.error("User search failed:", searchError);

      return {
        success: false,
        error: "People could not be searched right now.",
      };
    }

    const results = profiles ?? [];

    if (results.length === 0) {
      return {
        success: true,
        data: [],
      };
    }

    const targetIds = results.map((profile) => profile.id);

    const [
      { data: outgoingBlocks, error: outgoingBlockError },
      { data: incomingBlocks, error: incomingBlockError },
      { data: friendships, error: friendshipError },
      { data: sentRequests, error: sentRequestError },
      { data: receivedRequests, error: receivedRequestError },
    ] = await Promise.all([
      supabase
        .from("user_blocks")
        .select("blocked_id")
        .eq("blocker_id", user.id)
        .in("blocked_id", targetIds),

      supabase
        .from("user_blocks")
        .select("blocker_id")
        .eq("blocked_id", user.id)
        .in("blocker_id", targetIds),

      supabase
        .from("friendships")
        .select("user_low, user_high")
        .or(`user_low.eq.${user.id},user_high.eq.${user.id}`),

      supabase
        .from("friend_requests")
        .select("recipient_id, status")
        .eq("sender_id", user.id)
        .eq("status", "pending")
        .in("recipient_id", targetIds),

      supabase
        .from("friend_requests")
        .select("sender_id, status")
        .eq("recipient_id", user.id)
        .eq("status", "pending")
        .in("sender_id", targetIds),
    ]);

    if (
      outgoingBlockError ||
      incomingBlockError ||
      friendshipError ||
      sentRequestError ||
      receivedRequestError
    ) {
      console.error("Social relationship lookup failed.");

      return {
        success: false,
        error: "Search results could not be loaded.",
      };
    }

    const blockedIds = new Set([
      ...(outgoingBlocks ?? []).map((item) => item.blocked_id),
      ...(incomingBlocks ?? []).map((item) => item.blocker_id),
    ]);

    const friendIds = new Set(
      (friendships ?? []).map((friendship) =>
        friendship.user_low === user.id
          ? friendship.user_high
          : friendship.user_low,
      ),
    );

    const pendingIds = new Set([
      ...(sentRequests ?? []).map((request) => request.recipient_id),
      ...(receivedRequests ?? []).map((request) => request.sender_id),
    ]);

    const filteredProfiles = results
      .filter(
        (profile) =>
          !blockedIds.has(profile.id) &&
          !friendIds.has(profile.id) &&
          !pendingIds.has(profile.id),
      )
      .map(mapProfile);

    return {
      success: true,
      data: filteredProfiles,
    };
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") {
      return {
        success: false,
        error: "Please sign in to search for people.",
      };
    }

    console.error("User search failed:", error);

    return {
      success: false,
      error: "Search is temporarily unavailable.",
    };
  }
}

// ==========================================
// 5. SEND FRIEND REQUEST
// ==========================================

export async function sendFriendRequestAction(
  recipientId: string,
): Promise<ActionResult> {
  if (!isValidUuid(recipientId)) {
    return {
      success: false,
      error: "The selected user is invalid.",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (recipientId === user.id) {
      return {
        success: false,
        error: "You cannot send a friend request to yourself.",
      };
    }

    const [
      { data: recipient },
      { data: outgoingBlock },
      { data: incomingBlock },
      { data: friendship },
      { data: existingRequest },
      { data: reverseRequest },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id")
        .eq("id", recipientId)
        .maybeSingle(),

      supabase
        .from("user_blocks")
        .select("blocker_id")
        .eq("blocker_id", user.id)
        .eq("blocked_id", recipientId)
        .maybeSingle(),

      supabase
        .from("user_blocks")
        .select("blocker_id")
        .eq("blocker_id", recipientId)
        .eq("blocked_id", user.id)
        .maybeSingle(),

      supabase
        .from("friendships")
        .select("user_low")
        .or(
          `and(user_low.eq.${user.id},user_high.eq.${recipientId}),and(user_low.eq.${recipientId},user_high.eq.${user.id})`,
        )
        .maybeSingle(),

      supabase
        .from("friend_requests")
        .select("id, status")
        .eq("sender_id", user.id)
        .eq("recipient_id", recipientId)
        .maybeSingle(),

      supabase
        .from("friend_requests")
        .select("id, status")
        .eq("sender_id", recipientId)
        .eq("recipient_id", user.id)
        .maybeSingle(),
    ]);

    if (!recipient) {
      return {
        success: false,
        error: "That user could not be found.",
      };
    }

    if (outgoingBlock || incomingBlock) {
      return {
        success: false,
        error: "This connection is not available.",
      };
    }

    if (friendship) {
      return {
        success: false,
        error: "You are already friends.",
      };
    }

    if (reverseRequest?.status === "pending") {
      return {
        success: false,
        error: "This person has already sent you a friend request.",
      };
    }

    if (existingRequest?.status === "pending") {
      return {
        success: false,
        error: "You have already sent a friend request.",
      };
    }

    if (existingRequest) {
      const { error: updateError } = await supabase
        .from("friend_requests")
        .update({
          status: "pending",
        })
        .eq("id", existingRequest.id)
        .eq("sender_id", user.id);

      if (updateError) {
        return {
          success: false,
          error: "The friend request could not be sent.",
        };
      }
    } else {
      const { error: insertError } = await supabase
        .from("friend_requests")
        .insert({
          sender_id: user.id,
          recipient_id: recipientId,
          status: "pending",
        });

      if (insertError) {
        console.error("Friend request insert failed:", insertError);

        return {
          success: false,
          error:
            insertError.code === "23505"
              ? "A request already exists for this person."
              : "The friend request could not be sent.",
        };
      }
    }

    return {
      success: true,
    };
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") {
      return {
        success: false,
        error: "Please sign in to send friend requests.",
      };
    }

    console.error("Send friend request failed:", error);

    return {
      success: false,
      error: "The friend request could not be sent.",
    };
  }
}

// ==========================================
// 6. RESPOND TO FRIEND REQUEST
// ==========================================

export async function respondToFriendRequestAction(
  requestId: string,
  accept: boolean,
): Promise<ActionResult> {
  if (!isValidUuid(requestId) || typeof accept !== "boolean") {
    return {
      success: false,
      error: "The friend request information is invalid.",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    const { data: request, error: lookupError } = await supabase
      .from("friend_requests")
      .select("id, sender_id, recipient_id, status")
      .eq("id", requestId)
      .eq("recipient_id", user.id)
      .maybeSingle();

    if (lookupError || !request || request.status !== "pending") {
      return {
        success: false,
        error: "This friend request is no longer available.",
      };
    }

    const { data: block } = await supabase
      .from("user_blocks")
      .select("blocker_id")
      .or(
        `and(blocker_id.eq.${user.id},blocked_id.eq.${request.sender_id}),and(blocker_id.eq.${request.sender_id},blocked_id.eq.${user.id})`,
      )
      .maybeSingle();

    if (block) {
      return {
        success: false,
        error: "This connection is not available.",
      };
    }

    const { error: updateError } = await supabase
      .from("friend_requests")
      .update({
        status: accept ? "accepted" : "rejected",
      })
      .eq("id", requestId)
      .eq("recipient_id", user.id)
      .eq("status", "pending");

    if (updateError) {
      console.error("Friend request update failed:", updateError);

      return {
        success: false,
        error: "The friend request could not be updated.",
      };
    }

    return {
      success: true,
    };
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") {
      return {
        success: false,
        error: "Please sign in to manage friend requests.",
      };
    }

    console.error("Respond to friend request failed:", error);

    return {
      success: false,
      error: "The friend request could not be updated.",
    };
  }
}

// ==========================================
// 7. CREATE OR OPEN DIRECT CONVERSATION
// ==========================================

export async function createDirectConversationAction(
  otherUserId: string,
): Promise<ActionResult<ConversationCreated>> {
  if (!isValidUuid(otherUserId)) {
    return {
      success: false,
      error: "The selected user is invalid.",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (otherUserId === user.id) {
      return {
        success: false,
        error: "You cannot start a direct conversation with yourself.",
      };
    }

    const { data: blocks } = await supabase
      .from("user_blocks")
      .select("blocker_id")
      .or(
        `and(blocker_id.eq.${user.id},blocked_id.eq.${otherUserId}),and(blocker_id.eq.${otherUserId},blocked_id.eq.${user.id})`,
      )
      .limit(1);

    if (blocks && blocks.length > 0) {
      return {
        success: false,
        error: "This conversation is not available.",
      };
    }

    const { data: memberships, error: membershipError } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", user.id);

    if (membershipError) {
      return {
        success: false,
        error: "Your conversations could not be checked.",
      };
    }

    const conversationIds = (memberships ?? []).map(
      (membership) => membership.conversation_id,
    );

    if (conversationIds.length > 0) {
      const { data: directConversations } = await supabase
        .from("conversations")
        .select("id")
        .eq("type", "direct")
        .in("id", conversationIds);

      for (const conversation of directConversations ?? []) {
        const { data: otherMembership } = await supabase
          .from("conversation_members")
          .select("user_id")
          .eq("conversation_id", conversation.id)
          .eq("user_id", otherUserId)
          .maybeSingle();

        if (otherMembership) {
          return {
            success: true,
            data: {
              conversationId: conversation.id,
            },
          };
        }
      }
    }

    const { data: otherProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", otherUserId)
      .maybeSingle();

    if (!otherProfile) {
      return {
        success: false,
        error: "This user could not be found.",
      };
    }

    // Generate the ID before insertion.
    // This avoids needing INSERT ... RETURNING under the
    // conversations SELECT RLS policy.
    const conversationId = randomUUID();

    const { error: conversationError } = await supabase
      .from("conversations")
      .insert({
        id: conversationId,
        type: "direct",
        created_by: user.id,
      });

    if (conversationError) {
      await logConversationInsertFailure(
        "direct",
        supabase,
        user.id,
        conversationError,
      );

      return {
        success: false,
        error: "The conversation could not be created.",
      };
    }

    // The creator must be the first conversation member.
    const { error: ownerError } = await supabase
      .from("conversation_members")
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        role: "owner",
      });

    if (ownerError) {
      console.error("Direct conversation owner insert failed:", ownerError);

      return {
        success: false,
        error: "The conversation could not be initialized.",
      };
    }

    // Add the other participant after the creator becomes owner.
    const { error: memberError } = await supabase
      .from("conversation_members")
      .insert({
        conversation_id: conversationId,
        user_id: otherUserId,
        role: "member",
      });

    if (memberError) {
      console.error("Direct conversation member insert failed:", memberError);

      return {
        success: false,
        error: "The other person could not be added to the conversation.",
      };
    }

    return {
      success: true,
      data: {
        conversationId,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") {
      return {
        success: false,
        error: "Please sign in to start a conversation.",
      };
    }

    console.error("Create direct conversation failed:", error);

    return {
      success: false,
      error: "The conversation could not be created.",
    };
  }
}

// ==========================================
// 8. CREATE GROUP CONVERSATION
// ==========================================

export async function createGroupConversationAction(
  input: CreateGroupInput,
): Promise<ActionResult<ConversationCreated>> {
  if (
    !input ||
    typeof input.title !== "string" ||
    !Array.isArray(input.memberIds) ||
    input.memberIds.some((id) => !isValidUuid(id))
  ) {
    return {
      success: false,
      error: "The group information is invalid.",
    };
  }

  const title = normalizePlainText(input.title, 60);
  const description = normalizePlainText(
    typeof input.description === "string" ? input.description : "",
    200,
  );

  const memberIds = [...new Set(input.memberIds)];

  if (title.length < 2) {
    return {
      success: false,
      error: "Group name must contain at least two characters.",
    };
  }

  if (memberIds.length < 1 || memberIds.length > 99) {
    return {
      success: false,
      error: "A group must have between 1 and 99 invited members.",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (memberIds.includes(user.id)) {
      return {
        success: false,
        error: "You are automatically included in your group.",
      };
    }

    const { data: blockedUsers } = await supabase
      .from("user_blocks")
      .select("blocker_id, blocked_id")
      .or(
        `and(blocker_id.eq.${user.id},blocked_id.in.(${memberIds.join(",")})),and(blocker_id.in.(${memberIds.join(",")}),blocked_id.eq.${user.id})`,
      );

    if (blockedUsers && blockedUsers.length > 0) {
      return {
        success: false,
        error: "One or more selected members cannot be added.",
      };
    }

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .in("id", memberIds);

    if (profileError || profiles?.length !== memberIds.length) {
      return {
        success: false,
        error: "One or more selected members could not be found.",
      };
    }

    // Generate the ID before insertion.
    // This avoids needing INSERT ... RETURNING under the
    // conversations SELECT RLS policy.
    const conversationId = randomUUID();

    const { error: conversationError } = await supabase
      .from("conversations")
      .insert({
        id: conversationId,
        type: "group",
        title,
        description: description || null,
        created_by: user.id,
      });

    if (conversationError) {
      await logConversationInsertFailure(
        "group",
        supabase,
        user.id,
        conversationError,
      );

      return {
        success: false,
        error: "The group could not be created.",
      };
    }

    // The creator must be the first conversation member.
    const { error: ownerError } = await supabase
      .from("conversation_members")
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        role: "owner",
      });

    if (ownerError) {
      console.error("Group owner insert failed:", ownerError);

      return {
        success: false,
        error: "The group could not be initialized.",
      };
    }

    // Add invited members after the creator becomes owner.
    const { error: membersError } = await supabase
      .from("conversation_members")
      .insert(
        memberIds.map((memberId) => ({
          conversation_id: conversationId,
          user_id: memberId,
          role: "member" as const,
        })),
      );

    if (membersError) {
      console.error("Group members insert failed:", membersError);

      return {
        success: false,
        error: "The selected members could not be added to the group.",
      };
    }

    return {
      success: true,
      data: {
        conversationId,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") {
      return {
        success: false,
        error: "Please sign in to create a group.",
      };
    }

    console.error("Create group conversation failed:", error);

    return {
      success: false,
      error: "The group could not be created.",
    };
  }
}
