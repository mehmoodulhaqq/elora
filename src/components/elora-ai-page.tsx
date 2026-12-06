
"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  LoaderCircle,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  History,
  X,
} from "lucide-react";

type MessageRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
}

interface ApiResponse {
  success: boolean;
  data?: {
    text?: string;
    model?: string;
    provider?: string;
    conversationId?: string;
  };
  error?: string;
}

const MAX_MESSAGE_LENGTH = 6000;

const INITIAL_MESSAGE: ChatMessage = {
  id: "elora-welcome",
  role: "assistant",
  content:
    "Hello! I'm Elora AI. I can help you write, think through ideas, understand things, and much more. What would you like to work on?",
};

interface AiHistoryItem {
  id: string;
  title: string | null;
  updatedAt: string;
}

interface EloraAIPageProps {
  initialConversationId: string;
  initialMessages: ChatMessage[];
  initialConversations: AiHistoryItem[];
}

function createMessage(
  role: MessageRole,
  content: string,
): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    content,
  };
}

export default function EloraAIPage({ initialConversationId, initialMessages, initialConversations }: EloraAIPageProps) {
  const [conversationId, setConversationId] = useState(initialConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages.length ? initialMessages : [INITIAL_MESSAGE]);
  const [history, setHistory] = useState(initialConversations);
  const [showHistory, setShowHistory] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loadConversation = useCallback(async (id?: string) => {
    const url = id ? `/api/ai?conversationId=${encodeURIComponent(id)}` : "/api/ai";
    const response = await fetch(url, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok || !result?.success) return;
    setConversationId(result.data.conversationId ?? "");
    setMessages(result.data.messages?.length ? result.data.messages : [INITIAL_MESSAGE]);
    setHistory(result.data.conversations ?? []);
  }, []);

  useEffect(() => {
    function syncConversation(event: Event) {
      const id = (event as CustomEvent<string>).detail;
      void loadConversation(id || undefined);
    }
    window.addEventListener("elora-ai-conversation-changed", syncConversation);
    return () => window.removeEventListener("elora-ai-conversation-changed", syncConversation);
  }, [loadConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isSending]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = draft.trim();

    if (
      !content ||
      isSending ||
      content.length > MAX_MESSAGE_LENGTH
    ) {
      return;
    }

    setError(null);
    setDraft("");
    setIsSending(true);

    const updatedMessages = [
      ...messages,
      createMessage("user", content),
    ];

    setMessages(updatedMessages);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId,
          requestId: crypto.randomUUID(),
          content,
        }),
        cache: "no-store",
      });

      const result = (await response
        .json()
        .catch(() => null)) as ApiResponse | null;

      if (!response.ok || !result?.success || !result.data?.text) {
        throw new Error(
          result?.error ??
            "Elora AI couldn't process your message. Please try again.",
        );
      }

      if (result.data.conversationId) setConversationId(result.data.conversationId);
      setMessages((previous) => [
        ...previous,
        createMessage("assistant", result.data!.text ?? ""),
      ]);
      window.dispatchEvent(new CustomEvent("elora-ai-conversation-changed", { detail: result.data.conversationId ?? conversationId }));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }

  async function handleNewConversation() {
    if (isSending) return;
    setIsSending(true);
    try {
      const response = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "new" }), cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result?.success || !result.data?.conversationId) throw new Error(result?.error ?? "A new chat could not be started.");
      setConversationId(result.data.conversationId);
      setMessages([INITIAL_MESSAGE]);
      setDraft("");
      setError(null);
      setHistory((items) => [{ id: result.data.conversationId, title: "Elora AI", updatedAt: new Date().toISOString() }, ...items]);
      window.dispatchEvent(new CustomEvent("elora-ai-conversation-changed", { detail: result.data.conversationId }));
      textareaRef.current?.focus();
    } catch (error) {
      setError(error instanceof Error ? error.message : "A new chat could not be started.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSelectConversation(id: string) {
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", conversationId: id }),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result?.success) throw new Error(result?.error ?? "That chat could not be opened.");
      setShowHistory(false);
      window.dispatchEvent(new CustomEvent("elora-ai-conversation-changed", { detail: id }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "That chat could not be opened.");
    }
  }

  function handleDraftChange(value: string) {
    setDraft(value.slice(0, MAX_MESSAGE_LENGTH));
    if (error) setError(null);

    const textarea = textareaRef.current;

    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
    }
  }

  function handleComposerKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-7.5rem)] w-full max-w-5xl flex-col px-3 pb-4 pt-3 sm:px-5 sm:pt-5 lg:px-8 lg:pt-7">
      <section className="flex min-h-[600px] flex-1 flex-col overflow-hidden rounded-[28px] border border-border/80 bg-surface shadow-sm shadow-foreground/[0.035]">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-surface/90 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/chats"
              aria-label="Back to chats"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft size={19} strokeWidth={1.8} />
            </Link>

            <div className="flex size-11 shrink-0 items-center justify-center rounded-[16px] bg-primary text-primary-foreground shadow-sm shadow-primary/15">
              <Sparkles size={21} strokeWidth={1.8} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground sm:text-base">
                  Elora AI
                </h1>
                <span className="rounded-full border border-primary/15 bg-primary/[0.07] px-2 py-0.5 text-[9px] font-semibold tracking-wide text-primary">
                  AI
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                Your intelligent assistant
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((visible) => !visible)}
            aria-expanded={showHistory}
            aria-label="Show AI chat history"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/80 text-muted-foreground transition hover:bg-primary/[0.05] hover:text-primary"
          >
            {showHistory ? <X size={17} /> : <History size={17} />}
          </button>

          <button
            type="button"
            onClick={handleNewConversation}
            disabled={isSending}
            className="flex shrink-0 items-center gap-2 rounded-xl border border-border/80 bg-surface px-3 py-2.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/25 hover:bg-primary/[0.05] hover:text-primary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus size={15} />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </header>

        {showHistory && (
          <aside className="max-h-52 shrink-0 overflow-y-auto border-b border-border/70 bg-surface-muted/40 p-2" aria-label="AI chat history">
            {history.length ? history.map((item) => (
              <button key={item.id} type="button" onClick={() => { void handleSelectConversation(item.id); }} className={`block w-full truncate rounded-lg px-3 py-2 text-left text-xs transition hover:bg-primary/10 ${item.id === conversationId ? "font-semibold text-primary" : "text-muted-foreground"}`}>
                {item.title || "Elora AI chat"}
              </button>
            )) : <p className="px-3 py-3 text-xs text-muted-foreground">Your previous chats will appear here.</p>}
          </aside>
        )}

        <div
          className="app-scrollbar min-h-[360px] flex-1 space-y-5 overflow-y-auto bg-surface px-3 py-6 sm:px-7 sm:py-8"
          aria-label="Elora AI conversation"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.map((message) => {
            const isUser = message.role === "user";

            return (
              <article
                key={message.id}
                className={`flex items-start gap-3 ${
                  isUser ? "justify-end" : "justify-start"
                }`}
              >
                {!isUser && (
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[13px] border border-primary/10 bg-primary/[0.08] text-primary">
                    <Bot size={18} strokeWidth={1.8} />
                  </div>
                )}

                <div
                  className={[
                    "max-w-[90%] rounded-[21px] px-4 py-3.5 shadow-sm shadow-foreground/[0.02] sm:max-w-[78%] sm:px-5 sm:py-4",
                    isUser
                      ? "rounded-br-[7px] bg-chat-outgoing text-chat-outgoing-foreground"
                      : "rounded-bl-[7px] border border-border/80 bg-surface-muted/65 text-foreground",
                  ].join(" ")}
                >
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-[1.75] sm:text-sm">
                    {message.content}
                  </p>
                </div>
              </article>
            );
          })}

          {isSending && (
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[13px] border border-primary/10 bg-primary/[0.08] text-primary">
                <Bot size={18} />
              </div>

              <div className="flex items-center gap-2.5 rounded-[20px] rounded-bl-[7px] border border-border/80 bg-surface-muted/65 px-4 py-3.5 text-xs text-muted-foreground">
                <LoaderCircle
                  size={15}
                  className="animate-spin text-primary"
                />
                Elora is thinking...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-3 mb-2 rounded-xl border border-destructive/20 bg-destructive/[0.05] px-4 py-3 text-xs leading-relaxed text-destructive sm:mx-6"
          >
            {error}
          </div>
        )}

        <footer className="shrink-0 border-t border-border/70 bg-surface/95 px-3 py-4 sm:px-6 sm:py-5">
          <form onSubmit={handleSubmit}>
            <div className="flex items-end gap-2 rounded-[21px] border border-input bg-surface-muted/65 p-2 transition focus-within:border-primary/45 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/[0.07]">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(event) =>
                  handleDraftChange(event.target.value)
                }
                onKeyDown={handleComposerKeyDown}
                placeholder="Message Elora AI..."
                aria-label="Message Elora AI"
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={isSending}
                className="max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-3 text-[13px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/80 disabled:opacity-60 sm:text-sm"
              />

              <button
                type="submit"
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
                className="mb-0.5 flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-primary text-primary-foreground shadow-sm shadow-primary/15 transition hover:-translate-y-0.5 hover:opacity-90 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {isSending ? (
                  <LoaderCircle size={18} className="animate-spin" />
                ) : (
                  <Send size={18} strokeWidth={1.9} />
                )}
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-3 px-1">
              <p className="text-[10px] text-muted-foreground">
                Enter to send · Shift + Enter for a new line
              </p>
              <p className="hidden text-[10px] text-muted-foreground/70 sm:block">
                Elora AI can make mistakes. Check important information.
              </p>
            </div>
          </form>
        </footer>
      </section>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground/75">
        <MessageCircle size={12} />
        Your AI conversation is separate from your private chats.
      </p>
    </main>
  );
}
