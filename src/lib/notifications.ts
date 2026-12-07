/* ==========================================
   ELORA — NOTIFICATION UTILITIES
   File #54
   ========================================== */

import "server-only";

import * as webpush from "web-push";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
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

function normalizeText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function normalizeInternalHref(href: string | undefined): string {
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

function redactPushDiagnosticText(value: string): string {
  return value
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[redacted URL]")
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[redacted value]")
    .slice(0, 1000);
}

function sanitizePushDiagnosticValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redactPushDiagnosticText(value);
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map(sanitizePushDiagnosticValue);
  }

  if (typeof value === "object" && value !== null) {
    const sensitiveField = /endpoint|p256dh|auth|secret|token|key/i;
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !sensitiveField.test(key))
        .slice(0, 30)
        .map(([key, entry]) => [key, sanitizePushDiagnosticValue(entry)]),
    );
  }

  return value;
}

function getPushFailureDetails(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return { message: "Unknown Web Push error", statusCode: null, providerResponse: null };
  }

  const pushError = error as {
    message?: unknown;
    statusCode?: unknown;
    body?: unknown;
  };
  const statusCode = Number(pushError.statusCode);

  return {
    message:
      typeof pushError.message === "string"
        ? redactPushDiagnosticText(pushError.message)
        : "Web Push request failed",
    statusCode: Number.isFinite(statusCode) ? statusCode : null,
    providerResponse:
      pushError.body === undefined
        ? null
        : sanitizePushDiagnosticValue(pushError.body),
  };
}

// ==========================================
// 4. CREATE IN-APP NOTIFICATION
// ==========================================

export async function createNotification(
  client: NotificationClient,
  input: CreateNotificationInput,
): Promise<AppNotificationRecord> {
  const title = normalizeText(input.title, NOTIFICATION_LIMITS.title);

  const description = input.description
    ? normalizeText(input.description, NOTIFICATION_LIMITS.description)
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
    Math.min(Math.floor(options.limit ?? 30), NOTIFICATION_LIMITS.maxListSize),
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
    throw new Error("Browser push notifications are not configured.");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  vapidConfigured = true;
}

// ==========================================
// 9. BUILD PUSH SUBSCRIPTION
// ==========================================

function toWebPushSubscription(
  subscription: Pick<PushSubscription, "endpoint" | "p256dh_key" | "auth_key">,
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
  userId: string,
  payload: PushNotificationPayload,
): Promise<PushDeliveryResult> {
  if (!userId) {
    throw new Error("A push notification recipient is required.");
  }

  const safePayload = {
    title: normalizeText(payload.title, NOTIFICATION_LIMITS.title),
    body: normalizeText(payload.body ?? "", NOTIFICATION_LIMITS.pushBody),
    href: normalizeInternalHref(payload.href),
    tag: normalizeText(
      payload.tag ?? "elora-notification",
      NOTIFICATION_LIMITS.pushTag,
    ),
  };

  if (!safePayload.title) {
    throw new Error("A push notification title is required.");
  }

  // Push endpoints and encryption keys belong to other users. Read them only
  // from this server-only trusted delivery path; never expose the admin client.
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("Push subscription lookup is not configured:", {
      recipientId: userId,
      subscriptionsFound: null,
      attempted: 0,
      delivered: 0,
      expired: 0,
      failed: 1,
      ...getPushFailureDetails(error),
    });
    return { attempted: 0, delivered: 0, expired: 0, failed: 1 };
  }
  const { data: subscriptions, error: queryError } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh_key, auth_key")
    .eq("user_id", userId);

  if (queryError) {
    console.error("Push subscription lookup failed:", {
      recipientId: userId,
      subscriptionsFound: null,
      attempted: 0,
      delivered: 0,
      expired: 0,
      failed: 0,
      message: queryError.message,
      code: queryError.code,
    });

    throw new Error("Push subscriptions could not be loaded.");
  }

  const rows = subscriptions ?? [];

  const result: PushDeliveryResult = {
    attempted: rows.length,
    delivered: 0,
    expired: 0,
    failed: 0,
  };

  if (rows.length === 0) {
    console.info("Web Push recipient has no registered subscriptions:", {
      recipientId: userId,
      subscriptionsFound: 0,
      ...result,
    });
    return result;
  }

  try {
    configureVapid();
  } catch (error) {
    result.failed = rows.length;
    console.error("Web Push VAPID configuration failed:", {
      recipientId: userId,
      ...getPushFailureDetails(error),
    });
    console.info("Web Push recipient delivery summary:", {
      recipientId: userId,
      subscriptionsFound: rows.length,
      ...result,
    });
    return result;
  }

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
        const details = getPushFailureDetails(error);
        const statusCode = details.statusCode ?? 0;

        if (statusCode === 404 || statusCode === 410) {
          result.expired += 1;
          console.warn("Web Push subscription expired:", {
            recipientId: userId,
            statusCode,
            message: details.message,
            providerResponse: details.providerResponse,
          });

          const { error: deleteError } = await admin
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

        console.error("Web Push delivery failed:", {
          recipientId: userId,
          ...details,
        });
      }
    }),
  );

  console.info("Web Push recipient delivery summary:", {
    recipientId: userId,
    subscriptionsFound: rows.length,
    ...result,
  });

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
  const notification = await createNotification(client, input);

  if (push) {
    try {
      await sendPushNotificationToUser(input.userId, push);
    } catch (error) {
      // The in-app notification has already been saved.
      // Push delivery failure must not remove it.

      console.error("Push notification could not be sent:", error);
    }
  }

  return notification;
}
