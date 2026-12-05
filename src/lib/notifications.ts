/* ==========================================
   ELORA — NOTIFICATION UTILITIES
   File #54
   ========================================== */

import "server-only";

import webpush from "web-push";

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AppNotificationRecord,
  Database,
  NotificationType,
  PushSubscription,
} from "@/types";


// ==========================================
// 1. TYPES
// ==========================================

type NotificationClient = SupabaseClient<Database>;

export interface CreateNotificationInput {
  userId: string;
  actorId?: string | null;
  type: NotificationType;
  title: string;
  description?: string | null;
  entityType?: string | null;
  entityId?: string | null;
}

export interface NotificationListOptions {
  limit?: number;
  unreadOnly?: boolean;
}

export interface PushNotificationPayload {
  title: string;
  body?: string;
  href?: string;
  tag?: string;
}

export interface PushDeliveryResult {
  attempted: number;
  delivered: number;
  expired: number;
  failed: number;
}


// ==========================================
// 2. LIMITS
// ==========================================

const NOTIFICATION_LIMITS = {
  title: 120,
  description: 500,
  maxListSize: 100,
  pushBody: 240,
  pushTag: 100,
} as const;


// ==========================================
// 3. TEXT NORMALIZATION
// ==========================================

function normalizeText(
  value: string,
  maxLength: number,
): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}


function normalizeInternalHref(
  href: string | undefined,
): string {
  if (!href) {
    return "/";
  }

  const value = href.trim();

  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(value)
  ) {
    return "/";
  }

  return value.slice(0, 2048);
}


// ==========================================
// 4. CREATE IN-APP NOTIFICATION
// ==========================================

export async function createNotification(
  client: NotificationClient,
  input: CreateNotificationInput,
): Promise<AppNotificationRecord> {
  const title = normalizeText(
    input.title,
    NOTIFICATION_LIMITS.title,
  );

  const description = input.description
    ? normalizeText(
        input.description,
        NOTIFICATION_LIMITS.description,
      )
    : null;

  if (!input.userId || !title) {
    throw new Error("A notification recipient and title are required.");
  }

  const { data, error } = await client
    .from("notifications")
    .insert({
      user_id: input.userId,
      actor_id: input.actorId ?? null,
      notification_type: input.type,
      title,
      description,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("Notification creation failed:", error);

    throw new Error("The notification could not be created.");
  }

  return data;
}


// ==========================================
// 5. GET USER NOTIFICATIONS
// ==========================================

export async function getUserNotifications(
  client: NotificationClient,
  options: NotificationListOptions = {},
): Promise<AppNotificationRecord[]> {
  const limit = Math.max(
    1,
    Math.min(
      Math.floor(options.limit ?? 30),
      NOTIFICATION_LIMITS.maxListSize,
    ),
  );

  let query = client
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (options.unreadOnly) {
    query = query.is("read_at", null);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Notification query failed:", error);

    throw new Error("Your notifications could not be loaded.");
  }

  return (data ?? []) as AppNotificationRecord[];
}


// ==========================================
// 6. MARK ONE NOTIFICATION AS READ
// ==========================================

export async function markNotificationAsRead(
  client: NotificationClient,
  notificationId: string,
): Promise<void> {
  if (!notificationId) {
    throw new Error("A notification ID is required.");
  }

  const { error } = await client
    .from("notifications")
    .update({
      read_at: new Date().toISOString(),
    })
    .eq("id", notificationId)
    .is("read_at", null);

  if (error) {
    console.error("Mark notification as read failed:", error);

    throw new Error("The notification could not be updated.");
  }
}


// ==========================================
// 7. MARK ALL NOTIFICATIONS AS READ
// ==========================================

export async function markAllNotificationsAsRead(
  client: NotificationClient,
): Promise<void> {
  const { error } = await client
    .from("notifications")
    .update({
      read_at: new Date().toISOString(),
    })
    .is("read_at", null);

  if (error) {
    console.error("Mark all notifications read failed:", error);

    throw new Error("Your notifications could not be updated.");
  }
}


// ==========================================
// 8. VAPID CONFIGURATION
// ==========================================

let vapidConfigured = false;

function configureVapid(): void {
  if (vapidConfigured) {
    return;
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) {
    throw new Error(
      "Browser push notifications are not configured.",
    );
  }

  webpush.setVapidDetails(
    subject,
    publicKey,
    privateKey,
  );

  vapidConfigured = true;
}


// ==========================================
// 9. BUILD PUSH SUBSCRIPTION
// ==========================================

function toWebPushSubscription(
  subscription: Pick<
    PushSubscription,
    "endpoint" | "p256dh_key" | "auth_key"
  >,
): webpush.PushSubscription {
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: subscription.p256dh_key,
      auth: subscription.auth_key,
    },
  };
}


// ==========================================
// 10. SEND PUSH TO ONE USER
// ==========================================

export async function sendPushNotificationToUser(
  client: NotificationClient,
  userId: string,
  payload: PushNotificationPayload,
): Promise<PushDeliveryResult> {
  if (!userId) {
    throw new Error("A push notification recipient is required.");
  }

  configureVapid();

  const safePayload = {
    title: normalizeText(payload.title, NOTIFICATION_LIMITS.title),
    body: normalizeText(
      payload.body ?? "",
      NOTIFICATION_LIMITS.pushBody,
    ),
    href: normalizeInternalHref(payload.href),
    tag: normalizeText(
      payload.tag ?? "elora-notification",
      NOTIFICATION_LIMITS.pushTag,
    ),
  };

  if (!safePayload.title) {
    throw new Error("A push notification title is required.");
  }

  const {
    data: subscriptions,
    error: queryError,
  } = await client
    .from("push_subscriptions")
    .select("id, endpoint, p256dh_key, auth_key")
    .eq("user_id", userId);

  if (queryError) {
    console.error("Push subscription query failed:", queryError);

    throw new Error("Push subscriptions could not be loaded.");
  }

  const rows = subscriptions ?? [];

  const result: PushDeliveryResult = {
    attempted: rows.length,
    delivered: 0,
    expired: 0,
    failed: 0,
  };

  await Promise.all(
    rows.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          toWebPushSubscription(subscription),
          JSON.stringify(safePayload),
          {
            TTL: 60 * 60,
            urgency: "normal",
          },
        );

        result.delivered += 1;
      } catch (error) {
        const statusCode =
          typeof error === "object" &&
          error !== null &&
          "statusCode" in error
            ? Number(error.statusCode)
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          result.expired += 1;

          const { error: deleteError } = await client
            .from("push_subscriptions")
            .delete()
            .eq("id", subscription.id)
            .eq("user_id", userId);

          if (deleteError) {
            console.error(
              "Expired push subscription cleanup failed:",
              deleteError,
            );
          }

          return;
        }

        result.failed += 1;

        console.error(
          "Push notification delivery failed:",
          statusCode || "unknown status",
        );
      }
    }),
  );

  return result;
}


// ==========================================
// 11. CREATE AND SEND NOTIFICATION
// ==========================================

export async function createAndSendNotification(
  client: NotificationClient,
  input: CreateNotificationInput,
  push?: PushNotificationPayload,
): Promise<AppNotificationRecord> {
  const notification = await createNotification(
    client,
    input,
  );

  if (push) {
    try {
      await sendPushNotificationToUser(
        client,
        input.userId,
        push,
      );
    } catch (error) {
      // The in-app notification has already been saved.
      // Push delivery failure must not remove it.

      console.error("Push notification could not be sent:", error);
    }
  }

  return notification;
}