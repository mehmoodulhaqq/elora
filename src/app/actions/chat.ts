"use server";

/* ==========================================
   ELORA — CHAT SERVER ACTIONS
   File #39
   ========================================== */

import { createClient } from "@/lib/supabase/server";

import { createAndSendNotification } from "@/lib/notifications";

import { isValidUuid, normalizePlainText } from "@/lib/security";

import type { ActionResult, MessageSummary } from "@/types";

// ==========================================
// 1. SEND TEXT MESSAGE
// ==========================================

export async function sendMessageAction(
  conversationId: string,
  body: string,
): Promise<ActionResult<MessageSummary>> {
  // ----------------------------------------
  // Validate input
  // ----------------------------------------

  if (!isValidUuid(conversationId)) {
    return {
      success: false,
      error: "The conversation ID is invalid.",
    };
  }

  if (typeof body !== "string") {
    return {
      success: false,
      error: "Message content is invalid.",
    };
  }

  const messageBody = normalizePlainText(body, 5000);

  if (!messageBody) {
    return {
      success: false,
      error: "Write a message before sending.",
    };
  }

  // ----------------------------------------
  // Authenticate user
  // ----------------------------------------

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  // ----------------------------------------
  // Verify conversation membership
  // ----------------------------------------

  const { data: membership, error: membershipError } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    return {
      success: false,
      error: "You do not have access to this conversation.",
    };
  }

  // ----------------------------------------
  // Insert message
  // ----------------------------------------

  const { data: message, error: insertError } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: messageBody,
      message_type: "text",
    })
    .select(
      "id, conversation_id, sender_id, body, message_type, created_at, edited_at, deleted_at",
    )
    .single();

  if (insertError || !message) {
    console.error("Send message failed:", insertError);

    return {
      success: false,
      error: "Your message could not be sent. Please try again.",
    };
  }

  // ----------------------------------------
  // Create notifications for other members
  // ----------------------------------------

  try {
    const [
      { data: recipients, error: recipientsError },
      { data: senderProfile, error: profileError },
    ] = await Promise.all([
      supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", conversationId)
        .neq("user_id", user.id),

      supabase
        .from("profiles")
        .select("display_name, username")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (recipientsError) {
      throw recipientsError;
    }

    if (profileError) {
      console.error(
        "Sender profile could not be loaded for notifications:",
        profileError,
      );
    }

    const senderName =
      senderProfile?.display_name ||
      senderProfile?.username ||
      "Someone";

    const messagePreview =
      messageBody.length > 180
        ? `${messageBody.slice(0, 177)}...`
        : messageBody;

    const notificationTasks = (recipients ?? []).map(
      async (recipient) => {
        try {
          await createAndSendNotification(
            supabase,
            {
              userId: recipient.user_id,
              actorId: user.id,
              type: "message",
              title: `${senderName} sent you a message`,
              description: messagePreview,
              entityType: "conversation",
              entityId: conversationId,
            },
            {
              title: senderName,
              body: messagePreview,
              href: `/chats/${conversationId}`,
              tag: `elora-message-${conversationId}`,
            },
          );
        } catch (notificationError) {
          console.error(
            "Message notification failed for recipient:",
            recipient.user_id,
            notificationError,
          );
        }
      },
    );

    await Promise.all(notificationTasks);
  } catch (notificationError) {
    console.error(
      "Message notification processing failed:",
      notificationError,
    );
  }

  // ----------------------------------------
  // Return normalized result
  // ----------------------------------------

  return {
    success: true,
    data: {
      id: message.id,
      conversationId: message.conversation_id,
      senderId: message.sender_id,
      body: message.body,
      messageType: message.message_type,
      createdAt: message.created_at,
      editedAt: message.edited_at,
      deletedAt: message.deleted_at,
    },
  };
}

// ==========================================
// 2. MARK CONVERSATION AS READ
// ==========================================

export async function markConversationReadAction(
  conversationId: string,
): Promise<ActionResult> {
  // ----------------------------------------
  // Validate conversation ID
  // ----------------------------------------

  if (!isValidUuid(conversationId)) {
    return {
      success: false,
      error: "The conversation ID is invalid.",
    };
  }

  // ----------------------------------------
  // Authenticate user
  // ----------------------------------------

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Your session has expired. Please sign in again.",
    };
  }

  // ----------------------------------------
  // Update the current user's membership
  // ----------------------------------------

  const { data: updatedMembership, error: updateError } = await supabase
    .from("conversation_members")
    .update({
      last_read_at: new Date().toISOString(),
    })
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id)
    .select("conversation_id")
    .maybeSingle();

  if (updateError || !updatedMembership) {
    console.error("Mark conversation read failed:", updateError);

    return {
      success: false,
      error: "The conversation could not be marked as read.",
    };
  }

  // ----------------------------------------
  // Revalidate chat list
  // ----------------------------------------

  return {
    success: true,
  };
}