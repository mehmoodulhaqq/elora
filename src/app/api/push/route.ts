/* ==========================================
   ELORA — BROWSER PUSH API
   File #55
   ========================================== */

import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";


// ==========================================
// 1. TYPES
// ==========================================

interface BrowserPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}


// ==========================================
// 2. RESPONSE HELPERS
// ==========================================

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}


// ==========================================
// 3. VALIDATE SUBSCRIPTION
// ==========================================

function isValidSubscription(
  value: unknown,
): value is BrowserPushSubscription {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const subscription = value as Record<string, unknown>;

  if (
    typeof subscription.endpoint !== "string" ||
    typeof subscription.keys !== "object" ||
    subscription.keys === null
  ) {
    return false;
  }

  const keys = subscription.keys as Record<string, unknown>;

  if (
    typeof keys.p256dh !== "string" ||
    typeof keys.auth !== "string"
  ) {
    return false;
  }

  if (
    subscription.endpoint.length > 4096 ||
    keys.p256dh.length > 256 ||
    keys.auth.length > 256
  ) {
    return false;
  }

  try {
    const endpoint = new URL(subscription.endpoint);

    if (
      endpoint.protocol !== "https:" ||
      !endpoint.hostname
    ) {
      return false;
    }
  } catch {
    return false;
  }

  return (
    keys.p256dh.length >= 20 &&
    keys.auth.length >= 10
  );
}


// ==========================================
// 4. AUTHENTICATION
// ==========================================

async function getAuthenticatedClient() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      supabase,
      user: null,
    };
  }

  return {
    supabase,
    user,
  };
}


// ==========================================
// 5. GET PUBLIC VAPID KEY
// ==========================================

export async function GET() {
  const publicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  if (!publicKey) {
    return jsonResponse(
      {
        success: false,
        error: "Push notifications are not configured.",
      },
      503,
    );
  }

  return jsonResponse({
    success: true,
    publicKey,
  });
}


// ==========================================
// 6. REGISTER SUBSCRIPTION
// ==========================================

export async function POST(request: Request) {
  const contentLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (contentLength > 8192) {
    return jsonResponse(
      {
        success: false,
        error: "The subscription request is too large.",
      },
      413,
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        error: "Invalid JSON request.",
      },
      400,
    );
  }

  if (!isValidSubscription(body)) {
    return jsonResponse(
      {
        success: false,
        error: "The browser subscription is invalid.",
      },
      400,
    );
  }

  const { supabase, user } =
    await getAuthenticatedClient();

  if (!user) {
    return jsonResponse(
      {
        success: false,
        error: "Authentication is required.",
      },
      401,
    );
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint: body.endpoint,
        p256dh_key: body.keys.p256dh,
        auth_key: body.keys.auth,
      },
      {
        onConflict: "endpoint",
      },
    );

  if (error) {
    console.error("Push subscription registration failed:", error);

    return jsonResponse(
      {
        success: false,
        error: "Your browser subscription could not be saved.",
      },
      500,
    );
  }

  return jsonResponse({
    success: true,
    message: "Push notifications have been enabled.",
  });
}


// ==========================================
// 7. REMOVE SUBSCRIPTION
// ==========================================

export async function DELETE(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        error: "Invalid JSON request.",
      },
      400,
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("endpoint" in body) ||
    typeof body.endpoint !== "string" ||
    body.endpoint.length > 4096
  ) {
    return jsonResponse(
      {
        success: false,
        error: "A valid subscription endpoint is required.",
      },
      400,
    );
  }

  const { supabase, user } =
    await getAuthenticatedClient();

  if (!user) {
    return jsonResponse(
      {
        success: false,
        error: "Authentication is required.",
      },
      401,
    );
  }

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", body.endpoint);

  if (error) {
    console.error("Push subscription removal failed:", error);

    return jsonResponse(
      {
        success: false,
        error: "The browser subscription could not be removed.",
      },
      500,
    );
  }

  return jsonResponse({
    success: true,
    message: "Push notifications have been disabled for this browser.",
  });
}