import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { generateAiResponse, isAiConfigured, type AiMessage } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_MESSAGES = 30;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_TOTAL_CHARACTERS = 24000;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status, headers: { "Cache-Control": "no-store" } });
}

async function authenticate() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}

async function createConversation(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const id = randomUUID();
  const { error } = await supabase.from("conversations")
    .insert({ id, type: "ai", title: "Elora AI", created_by: userId, ai_active: true });
  if (error) return { id: null, error };
  const { error: memberError } = await supabase.from("conversation_members").insert({
    conversation_id: id, user_id: userId, role: "owner",
  });
  return memberError ? { id: null, error: memberError } : { id, error: null };
}

export async function GET(request: Request) {
  const { supabase, user } = await authenticate();
  if (!user) return errorResponse("Your session has expired. Please sign in again.", 401);

  const { data: conversations, error: conversationError } = await supabase.from("conversations")
    .select("id, title, updated_at, ai_active").eq("type", "ai").eq("created_by", user.id)
    .order("updated_at", { ascending: false }).limit(50);
  if (conversationError) return errorResponse("Your AI history could not be loaded.", 500);

  const requestedId = new URL(request.url).searchParams.get("conversationId");
  const conversation = requestedId
    ? conversations?.find((item) => item.id === requestedId)
    : conversations?.find((item) => item.ai_active) ?? conversations?.[0];
  if (requestedId && !conversation) return errorResponse("That AI conversation was not found.", 404);

  let messages: { id: string; role: "user" | "assistant"; content: string }[] = [];
  if (conversation) {
    const { data, error } = await supabase.from("messages")
      .select("id, body, message_type").eq("conversation_id", conversation.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);
    if (error) return errorResponse("Your AI messages could not be loaded.", 500);
    messages = (data ?? []).reverse().flatMap((item) => item.body ? [{
      id: item.id,
      role: item.message_type === "ai" ? "assistant" as const : "user" as const,
      content: item.body,
    }] : []);
  }

  return NextResponse.json({ success: true, data: {
    conversationId: conversation?.id ?? null,
    messages,
    conversations: (conversations ?? []).map((item) => ({ id: item.id, title: item.title, updatedAt: item.updated_at })),
  } }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) return errorResponse("The request must use JSON.", 415);
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 128 * 1024) return errorResponse("The request is too large.", 413);
  let rawBody: string;
  try { rawBody = await request.text(); } catch { return errorResponse("The request body could not be read.", 400); }
  if (new TextEncoder().encode(rawBody).byteLength > 128 * 1024) return errorResponse("The request is too large.", 413);
  let body: unknown;
  try { body = JSON.parse(rawBody); } catch { return errorResponse("The request contains invalid JSON.", 400); }
  if (!body || typeof body !== "object") return errorResponse("The request is invalid.", 400);

  const { supabase, user } = await authenticate();
  if (!user) return errorResponse("Your session has expired. Please sign in again.", 401);

  if ("action" in body && body.action === "new") {
    const { error: deactivateError } = await supabase.from("conversations").update({ ai_active: false })
      .eq("type", "ai").eq("created_by", user.id).eq("ai_active", true);
    if (deactivateError) return errorResponse("The current AI chat could not be saved as history.", 500);
    const { id, error } = await createConversation(supabase, user.id);
    if (error || !id) return errorResponse("A new AI chat could not be started.", 500);
    return NextResponse.json({ success: true, data: { conversationId: id } }, { headers: { "Cache-Control": "no-store" } });
  }

  if ("action" in body && body.action === "activate") {
    if (!("conversationId" in body) || typeof body.conversationId !== "string" || !UUID_PATTERN.test(body.conversationId)) {
      return errorResponse("The conversation was not found.", 404);
    }
    const { data: target } = await supabase.from("conversations").select("id")
      .eq("id", body.conversationId).eq("type", "ai").eq("created_by", user.id).maybeSingle();
    if (!target) return errorResponse("The conversation was not found.", 404);
    const { error: clearError } = await supabase.from("conversations").update({ ai_active: false })
      .eq("type", "ai").eq("created_by", user.id).eq("ai_active", true);
    if (clearError) return errorResponse("That AI chat could not be opened.", 500);
    const { error: activateError } = await supabase.from("conversations").update({ ai_active: true })
      .eq("id", target.id).eq("created_by", user.id);
    if (activateError) return errorResponse("That AI chat could not be opened.", 500);
    return NextResponse.json({ success: true, data: { conversationId: target.id } }, { headers: { "Cache-Control": "no-store" } });
  }

  if (!("content" in body) || typeof body.content !== "string" || !("requestId" in body) || typeof body.requestId !== "string" || !UUID_PATTERN.test(body.requestId)) {
    return errorResponse("The message is invalid.", 400);
  }
  const content = body.content.replace(/[\u0000-\u0008\u000B\u000C-\u001F\u007F]/g, "").trim();
  if (!content || content.length > MAX_MESSAGE_LENGTH) return errorResponse("The message is empty or too long.", 400);
  if (!isAiConfigured()) return errorResponse("Elora AI is not configured yet.", 503);

  let conversationId = "conversationId" in body && typeof body.conversationId === "string" ? body.conversationId : "";
  if (conversationId && !UUID_PATTERN.test(conversationId)) return errorResponse("The conversation was not found.", 404);
  if (conversationId) {
    const { data } = await supabase.from("conversations").select("id")
      .eq("id", conversationId).eq("type", "ai").eq("created_by", user.id).maybeSingle();
    if (!data) return errorResponse("The conversation was not found.", 404);
  } else {
    const { data: activeConversation, error: activeConversationError } = await supabase
      .from("conversations")
      .select("id")
      .eq("type", "ai")
      .eq("created_by", user.id)
      .eq("ai_active", true)
      .maybeSingle();
    if (activeConversationError) return errorResponse("Your AI chat could not be loaded.", 500);

    if (activeConversation) {
      conversationId = activeConversation.id;
    } else {
      const created = await createConversation(supabase, user.id);
      if (created.error || !created.id) return errorResponse("An AI conversation could not be started.", 500);
      conversationId = created.id;
    }
  }

  const { error: clearActiveError } = await supabase.from("conversations").update({ ai_active: false })
    .eq("type", "ai").eq("created_by", user.id).eq("ai_active", true).neq("id", conversationId);
  if (clearActiveError) return errorResponse("The AI chat could not be selected.", 500);
  const { error: setActiveError } = await supabase.from("conversations").update({ ai_active: true })
    .eq("id", conversationId).eq("created_by", user.id);
  if (setActiveError) return errorResponse("The AI chat could not be selected.", 500);

  const { data: savedReply } = await supabase.from("messages").select("id, body")
    .eq("conversation_id", conversationId).eq("request_id", body.requestId)
    .eq("message_type", "ai").maybeSingle();
  if (savedReply?.body) return NextResponse.json({ success: true, data: {
    text: savedReply.body, model: "stored", provider: "stored", conversationId, messageId: savedReply.id,
  } }, { headers: { "Cache-Control": "no-store" } });

  const { error: saveUserError } = await supabase.from("messages").insert({
    conversation_id: conversationId, sender_id: user.id, body: content, message_type: "text", request_id: body.requestId,
  });
  if (saveUserError) return errorResponse(saveUserError.code === "23505" ? "This message is already being processed." : "Your message could not be saved.", saveUserError.code === "23505" ? 409 : 500);

  const { data: history, error: historyError } = await supabase.from("messages")
    .select("body, message_type").eq("conversation_id", conversationId).is("deleted_at", null)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(MAX_MESSAGES);
  if (historyError) return errorResponse("The AI conversation could not be loaded.", 500);
  const messages: AiMessage[] = (history ?? []).reverse().flatMap((item) => item.body ? [{
    role: item.message_type === "ai" ? "assistant" as const : "user" as const,
    content: item.body,
  }] : []);
  while (messages.length > 1 && messages.reduce((sum, item) => sum + item.content.length, 0) > MAX_TOTAL_CHARACTERS) messages.shift();

  const { data: profile, error: profileError } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (profileError) return errorResponse("Your account information could not be loaded.", 500);

  try {
    const result = await generateAiResponse({ messages, userDisplayName: profile?.display_name ?? null });
    const { data: savedMessage, error: saveAssistantError } = await supabase.from("messages").insert({
      conversation_id: conversationId, sender_id: user.id, body: result.text, message_type: "ai", request_id: body.requestId,
    }).select("id").single();
    if (saveAssistantError || !savedMessage) return errorResponse("Elora's reply could not be saved. Please try again.", 500);

    await supabase.from("conversations").update({ title: content.slice(0, 60), last_message_at: new Date().toISOString() })
      .eq("id", conversationId).eq("created_by", user.id);
    return NextResponse.json({ success: true, data: {
      text: result.text, model: result.model, provider: result.provider, conversationId, messageId: savedMessage.id,
    } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Elora AI request failed:", error instanceof Error ? error.message : "Unknown error");
    return errorResponse("Elora AI is temporarily unavailable. Please try again later.", 503);
  }
}
