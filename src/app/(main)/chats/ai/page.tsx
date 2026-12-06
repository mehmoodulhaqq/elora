
import { redirect } from "next/navigation";

import EloraAIPage from "@/components/elora-ai-page";
import { createClient } from "@/lib/supabase/server";

export default async function EloraAIChatPage({
  searchParams,
}: {
  searchParams: Promise<{ conversationId?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/welcome");
  }

  const { data: conversations } = await supabase
    .from("conversations")
    .select("id, title, updated_at, ai_active")
    .eq("type", "ai")
    .eq("created_by", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  const aiConversations = conversations ?? [];
  const { conversationId: requestedConversationId } = await searchParams;
  const activeConversation = requestedConversationId
    ? aiConversations.find((conversation) => conversation.id === requestedConversationId)
    : aiConversations.find((conversation) => conversation.ai_active) ?? aiConversations[0];

  if (requestedConversationId && !activeConversation) redirect("/chats/ai");

  let initialMessages: { id: string; role: "user" | "assistant"; content: string }[] = [];
  if (activeConversation) {
    const { data } = await supabase
      .from("messages")
      .select("id, body, message_type")
      .eq("conversation_id", activeConversation.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);
    initialMessages = (data ?? []).reverse().flatMap((message) => message.body ? [{
      id: message.id,
      role: message.message_type === "ai" ? "assistant" as const : "user" as const,
      content: message.body,
    }] : []);
  }

  return (
    <EloraAIPage
      initialConversationId={activeConversation?.id ?? ""}
      initialMessages={initialMessages}
      initialConversations={aiConversations.map((conversation) => ({
        id: conversation.id,
        title: conversation.title,
        updatedAt: conversation.updated_at,
      }))}
    />
  );
}
