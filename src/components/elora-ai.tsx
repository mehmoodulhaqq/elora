
"use client";

/* ==========================================
   ELORA — AI ASSISTANT
   File #58
   ========================================== */

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  Bot,
  LoaderCircle,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";


// ==========================================
// 1. TYPES
// ==========================================

type MessageRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
}

interface ApiResponse {
  success: boolean;
  data?: {
    text: string;
    model: string;
    provider: string;
  };
  error?: string;
}


// ==========================================
// 2. CONFIGURATION
// ==========================================

const MAX_MESSAGES = 30;
const MAX_MESSAGE_LENGTH = 6000;
const MAX_TOTAL_CHARACTERS = 24000;

const INITIAL_MESSAGE: ChatMessage = {
  id: "elora-welcome",
  role: "assistant",
  content:
    "Hello! I'm Elora AI. How can I help you today?",
};


// ==========================================
// 3. MESSAGE HELPERS
// ==========================================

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


function prepareConversation(
  messages: readonly ChatMessage[],
): Array<{
  role: MessageRole;
  content: string;
}> {
  const conversation = messages
    .filter((message) => message.id !== INITIAL_MESSAGE.id)
    .map(({ role, content }) => ({
      role,
      content,
    }))
    .slice(-MAX_MESSAGES);

  let totalCharacters = conversation.reduce(
    (total, message) => total + message.content.length,
    0,
  );

  while (
    conversation.length > 1 &&
    totalCharacters > MAX_TOTAL_CHARACTERS
  ) {
    const removed = conversation.shift();

    totalCharacters -= removed?.content.length ?? 0;
  }

  return conversation;
}


// ==========================================
// 4. COMPONENT
// ==========================================

export default function EloraAI() {
  const dialogId = useId();

  const [open, setOpen] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    INITIAL_MESSAGE,
  ]);

  const [draft, setDraft] = useState("");

  const [isSending, setIsSending] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);


  // ========================================
  // 5. SCROLL TO LATEST MESSAGE
  // ========================================

  useEffect(() => {
    if (!open) return;

    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, open, isSending]);


  // ========================================
  // 6. FOCUS INPUT WHEN OPENED
  // ========================================

  useEffect(() => {
    if (!open) return;

    const timeout = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [open]);


  // ========================================
  // 7. ESCAPE KEY
  // ========================================

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [open]);


  // ========================================
  // 8. SEND MESSAGE
  // ========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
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

    const userMessage = createMessage(
      "user",
      content,
    );

    const updatedMessages = [
      ...messages,
      userMessage,
    ];

    setMessages(updatedMessages);

    try {
      const conversation = prepareConversation(
        updatedMessages,
      );

      const response = await fetch("/api/ai", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          messages: conversation,
        }),

        cache: "no-store",
      });

      const result = await response
        .json()
        .catch(() => null) as ApiResponse | null;

      if (!response.ok || !result?.success || !result.data?.text) {
        throw new Error(
          result?.error ??
            "Elora AI couldn't process your message. Please try again.",
        );
      }

      const assistantMessage = createMessage(
        "assistant",
        result.data.text,
      );

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  }


  // ========================================
  // 9. RESET CONVERSATION
  // ========================================

  function handleNewConversation() {
    if (isSending) return;

    setMessages([INITIAL_MESSAGE]);
    setDraft("");
    setError(null);

    textareaRef.current?.focus();
  }


  // ========================================
  // 10. RENDER
  // ========================================

  return (
    <>
      {/* ==================================
          FLOATING AI BUTTON
      ================================== */}

      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open Elora AI assistant"
          aria-haspopup="dialog"
          className="fixed bottom-24 right-4 z-[80] flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-primary-foreground shadow-xl transition hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:bottom-6 sm:right-6"
        >
          <Sparkles size={19} />

          <span className="text-sm font-semibold">
            Ask Elora AI
          </span>
        </button>
      )}


      {/* ==================================
          AI CHAT PANEL
      ================================== */}

      {open && (
        <section
          id={dialogId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${dialogId}-title`}
          className="fixed inset-x-2 bottom-3 z-[80] flex h-[min(650px,calc(100dvh-6rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(650px,calc(100dvh-3rem))] sm:w-[420px]"
        >
          {/* ==================================
              HEADER
          ================================== */}

          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Sparkles size={21} />
              </div>

              <div className="min-w-0">
                <h2
                  id={`${dialogId}-title`}
                  className="font-semibold text-foreground"
                >
                  Elora AI
                </h2>

                <p className="text-xs text-muted-foreground">
                  Your intelligent assistant
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleNewConversation}
                disabled={isSending}
                aria-label="Start a new conversation"
                title="New conversation"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
              >
                <MessageCircle size={18} />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Elora AI"
                title="Close"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
              >
                <X size={19} />
              </button>
            </div>
          </header>


          {/* ==================================
              MESSAGES
          ================================== */}

          <div
            className="app-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
            aria-label="Conversation messages"
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message) => {
              const isUser = message.role === "user";

              return (
                <div
                  key={message.id}
                  className={[
                    "flex items-start gap-2.5",
                    isUser ? "justify-end" : "justify-start",
                  ].join(" ")}
                >
                  {!isUser && (
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                      <Bot size={17} />
                    </div>
                  )}

                  <div
                    className={[
                      "max-w-[85%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed",
                      isUser
                        ? "rounded-br-md bg-chat-outgoing text-chat-outgoing-foreground"
                        : "rounded-bl-md border border-border bg-surface-muted text-foreground",
                    ].join(" ")}
                  >
                    <p className="whitespace-pre-wrap break-words">
                      {message.content}
                    </p>
                  </div>
                </div>
              );
            })}


            {/* Loading indicator */}

            {isSending && (
              <div className="flex items-start gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                  <Bot size={17} />
                </div>

                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-border bg-surface-muted px-4 py-3 text-sm text-muted-foreground">
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                  />

                  Elora is thinking...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>


          {/* ==================================
              ERROR MESSAGE
          ================================== */}

          {error && (
            <div
              role="alert"
              className="mx-4 mb-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5"
            >
              <p className="text-xs leading-relaxed text-destructive">
                {error}
              </p>
            </div>
          )}


          {/* ==================================
              MESSAGE INPUT
          ================================== */}

          <form
            onSubmit={handleSubmit}
            className="shrink-0 border-t border-border bg-surface p-3"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-input bg-surface-muted p-2 transition focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();

                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask Elora anything..."
                aria-label="Message Elora AI"
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={isSending}
                className="max-h-32 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
              />

              <button
                type="submit"
                disabled={
                  isSending ||
                  !draft.trim() ||
                  draft.length > MAX_MESSAGE_LENGTH
                }
                aria-label="Send message"
                title="Send message"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSending ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <Send size={18} />
                )}
              </button>
            </div>

            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              Elora AI can make mistakes. Check important information.
            </p>
          </form>
        </section>
      )}
    </>
  );
}
