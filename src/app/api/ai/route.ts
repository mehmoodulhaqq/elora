
/* ==========================================
   ELORA — AI API ROUTE
   File #57
   ========================================== */

import { NextResponse } from "next/server";

import {
  generateAiResponse,
  isAiConfigured,
  type AiMessage,
} from "@/lib/ai";

import { createClient } from "@/lib/supabase/server";


// ==========================================
// 1. ROUTE CONFIGURATION
// ==========================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AI_REQUEST_LIMITS = {
  maxBodyBytes: 128 * 1024,
  maxMessages: 30,
  maxMessageLength: 6000,
  maxTotalCharacters: 24000,
} as const;


// ==========================================
// 2. RESPONSE HELPERS
// ==========================================

function jsonError(
  message: string,
  status: number,
) {
  return NextResponse.json(
    { success: false, error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}


// ==========================================
// 3. INPUT VALIDATION
// ==========================================

function validateMessages(
  value: unknown,
): AiMessage[] | null {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > AI_REQUEST_LIMITS.maxMessages
  ) {
    return null;
  }

  const messages: AiMessage[] = [];
  let totalCharacters = 0;

  for (const item of value) {
    if (
      !item ||
      typeof item !== "object" ||
      !("role" in item) ||
      !("content" in item)
    ) {
      return null;
    }

    const role = item.role;
    const content = item.content;

    if (
      role !== "user" &&
      role !== "assistant"
    ) {
      return null;
    }

    if (
      typeof content !== "string" ||
      content.trim().length === 0 ||
      content.length > AI_REQUEST_LIMITS.maxMessageLength
    ) {
      return null;
    }

    const normalizedContent = content
      .replace(
        /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
        "",
      )
      .trim();

    if (!normalizedContent) {
      return null;
    }

    totalCharacters += normalizedContent.length;

    if (
      totalCharacters >
      AI_REQUEST_LIMITS.maxTotalCharacters
    ) {
      return null;
    }

    messages.push({
      role,
      content: normalizedContent,
    });
  }

  if (
    messages[messages.length - 1]?.role !== "user"
  ) {
    return null;
  }

  return messages;
}


// ==========================================
// 4. POST — GENERATE AI RESPONSE
// ==========================================

export async function POST(request: Request) {
  // ----------------------------------------
  // Check request content type
  // ----------------------------------------

  const contentType =
    request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError(
      "The request must use JSON.",
      415,
    );
  }


  // ----------------------------------------
  // Check declared request size
  // ----------------------------------------

  const declaredLength = Number(
    request.headers.get("content-length") ?? 0,
  );

  if (
    Number.isFinite(declaredLength) &&
    declaredLength > AI_REQUEST_LIMITS.maxBodyBytes
  ) {
    return jsonError(
      "The request is too large.",
      413,
    );
  }


  // ----------------------------------------
  // Read and enforce actual body size
  // ----------------------------------------

  let rawBody: string;

  try {
    rawBody = await request.text();
  } catch {
    return jsonError(
      "The request body could not be read.",
      400,
    );
  }

  const actualBodySize = new TextEncoder().encode(
    rawBody,
  ).byteLength;

  if (actualBodySize > AI_REQUEST_LIMITS.maxBodyBytes) {
    return jsonError(
      "The request is too large.",
      413,
    );
  }


  // ----------------------------------------
  // Parse JSON
  // ----------------------------------------

  let body: unknown;

  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonError(
      "The request contains invalid JSON.",
      400,
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("messages" in body)
  ) {
    return jsonError(
      "A conversation message is required.",
      400,
    );
  }


  // ----------------------------------------
  // Validate conversation messages
  // ----------------------------------------

  const messages = validateMessages(
    body.messages,
  );

  if (!messages) {
    return jsonError(
      "The conversation contains invalid messages or exceeds the allowed limits.",
      400,
    );
  }


  // ----------------------------------------
  // Check AI configuration
  // ----------------------------------------

  if (!isAiConfigured()) {
    return jsonError(
      "Elora AI is not configured yet.",
      503,
    );
  }


  // ----------------------------------------
  // Authenticate the current user
  // ----------------------------------------

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonError(
      "Your session has expired. Please sign in again.",
      401,
    );
  }


  // ----------------------------------------
  // Retrieve the user's display name
  // ----------------------------------------

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "Elora AI profile lookup failed:",
      profileError,
    );

    return jsonError(
      "Your account information could not be loaded.",
      500,
    );
  }


  // ----------------------------------------
  // Generate AI response
  // ----------------------------------------

  try {
    const result = await generateAiResponse({
      messages,
      userDisplayName: profile?.display_name ?? null,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          text: result.text,
          model: result.model,
          provider: result.provider,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error(
      "Elora AI request failed:",
      error instanceof Error
        ? error.message
        : "Unknown error",
    );

    return jsonError(
      "Elora AI is temporarily unavailable. Please try again later.",
      503,
    );
  }
}
