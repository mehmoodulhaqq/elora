
"use client";

/* ==========================================
   ELORA — MESSAGING COMPONENT
   File #41
   ========================================== */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import {
  Check,
  CheckCheck,
  LoaderCircle,
  MessageCircle,
  Send,
  Wifi,
  WifiOff,
} from "lucide-react";

import {
  markConversationReadAction,
  sendMessageAction,
} from "@/app/actions/chat";

import { getSafeErrorMessage } from "@/lib/validation-errors";

import { createClient } from "@/lib/supabase/client";

import { subscribeToConversationMessages } from "@/lib/supabase/realtime";

import type { Message } from "@/types";


// ==========================================
// 1. TYPES
// ==========================================

type MessageItem = Pick<
  Message,
  | "id"
  | "conversation_id"
  | "sender_id"
  | "body"
  | "message_type"
  | "created_at"
  | "edited_at"
  | "deleted_at"
>;

interface MessagingProps {
  conversationId: string;
  currentUserId: string;
}

type ConnectionState =
  | "connecting"
  | "connected"
  | "disconnected";


// ==========================================
// 2. CONSTANTS
// ==========================================

const MESSAGE_LIMIT = 100;
const MESSAGE_MAX_LENGTH = 5000;


// ==========================================
// 3. DATE HELPERS
// ==========================================

function formatMessageTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}


function formatMessageDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}


function isSameCalendarDay(
  first: string,
  second: string,
): boolean {
  const firstDate = new Date(first);
  const secondDate = new Date(second);

  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
}


// ==========================================
// 4. MESSAGE CONTENT
// ==========================================

function getMessageContent(message: MessageItem): string {
  if (message.deleted_at) {
    return "This message was deleted";
  }

  if (message.body?.trim()) {
    return message.body;
  }

  const previews: Record<string, string> = {
    image: "Photo",
    video: "Video",
    audio: "Voice message",
    file: "File attachment",
    system: "Conversation update",
    ai: "Elora AI message",
    text: "Message",
  };

  return previews[message.message_type] ?? "Message";
}


// ==========================================
// 5. MESSAGE STATUS
// ==========================================

function MessageStatus({
  edited,
}: {
  edited: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1 text-[10px] opacity-65">
      {edited && <span>Edited</span>}
      <Check size={13} aria-label="Sent" />
    </span>
  );
}


// ==========================================
// 6. MESSAGE BUBBLE
// ==========================================

function MessageBubble({
  message,
  ownMessage,
  showSender,
  senderName,
}: {
  message: MessageItem;
  ownMessage: boolean;
  showSender: boolean;
  senderName: string | null;
}) {
  const deleted = Boolean(message.deleted_at);

  return (
    <article
      className={[
        "flex w-full",
        ownMessage ? "justify-end" : "justify-start",
      ].join(" ")}
    >
      <div
        className={[
          "max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[75%]",
          ownMessage
            ? "rounded-br-md bg-chat-outgoing text-chat-outgoing-foreground"
            : "rounded-bl-md border border-border bg-chat-incoming text-chat-incoming-foreground",
        ].join(" ")}
      >
        {showSender && senderName && (
          <p className="mb-1 text-[11px] font-semibold text-primary">
            {senderName}
          </p>
        )}

        <p
          className={[
            "whitespace-pre-wrap break-words text-sm leading-relaxed",
            deleted ? "italic opacity-60" : "",
          ].join(" ")}
        >
          {getMessageContent(message)}
        </p>

        <div className="mt-1.5 flex items-center justify-end gap-2">
          <time
            dateTime={message.created_at}
            className="text-[10px] opacity-60"
          >
            {formatMessageTime(message.created_at)}
          </time>

          {ownMessage && !deleted && (
            <MessageStatus
              edited={Boolean(message.edited_at)}
            />
          )}

          {!ownMessage && message.edited_at && !deleted && (
            <span className="text-[10px] opacity-60">
              Edited
            </span>
          )}
        </div>
      </div>
    </article>
  );
}


// ==========================================
// 7. MESSAGING COMPONENT
// ==========================================

export default function Messaging({
  conversationId,
  currentUserId,
}: MessagingProps) {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [connectionState, setConnectionState] =
    useState<ConnectionState>("connecting");

  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const mountedRef = useRef(true);


  // ========================================
  // 8. LOAD RECENT MESSAGES
  // ========================================

  const refreshMessages = useCallback(async () => {
    const supabase = createClient();

    const {
      data,
      error: queryError,
    } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, body, message_type, created_at, edited_at, deleted_at",
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_LIMIT);

    if (queryError) {
      throw new Error(queryError.message);
    }

    const orderedMessages = [...(data ?? [])].reverse();

    if (mountedRef.current) {
      setMessages(orderedMessages);
      setError(null);
    }

    return orderedMessages;
  }, [conversationId]);


  // ========================================
  // 9. MARK CONVERSATION AS READ
  // ========================================

  const markAsRead = useCallback(async () => {
    if (document.visibilityState !== "visible") {
      return;
    }

    const result = await markConversationReadAction(
      conversationId,
    );

    if (!result.success) {
      console.error(
        "Could not update conversation read status:",
        result.error,
      );
    }
  }, [conversationId]);


  // ========================================
  // 10. INITIAL LOAD AND REALTIME
  // ========================================

  useEffect(() => {
    mountedRef.current = true;

    const supabase = createClient();

    let active = true;

    async function initialize() {
      try {
        await refreshMessages();

        if (!active) {
          return;
        }

        setLoading(false);

        await markAsRead();
      } catch (loadError) {
        console.error(
          "Conversation messages could not be loaded:",
          loadError,
        );

        if (active) {
          setError(
            getSafeErrorMessage(
              loadError,
              "Messages could not be loaded. Please try again.",
            ),
          );

          setLoading(false);
        }
      }
    }

    void initialize();

    const channel = subscribeToConversationMessages(
      supabase,
      conversationId,
      () => {
        void refreshMessages()
          .then(() => markAsRead())
          .catch((refreshError) => {
            console.error(
              "Realtime message refresh failed:",
              refreshError,
            );
          });
      },
      (status) => {
        if (!active) {
          return;
        }

        if (status === "SUBSCRIBED") {
          setConnectionState("connected");
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setConnectionState("disconnected");
        } else {
          setConnectionState("connecting");
        }
      },
    );

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refreshMessages()
          .then(() => markAsRead())
          .catch((visibilityError) => {
            console.error(
              "Could not refresh messages after returning to the tab:",
              visibilityError,
            );
          });
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {
      active = false;
      mountedRef.current = false;

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );

      void supabase.removeChannel(channel);
    };
  }, [
    conversationId,
    markAsRead,
    refreshMessages,
  ]);


  // ========================================
  // 11. SCROLL TO LATEST MESSAGE
  // ========================================

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);


  // ========================================
  // 12. SEND MESSAGE
  // ========================================

  async function handleSendMessage(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const body = messageText.trim();

    if (!body || sending) {
      return;
    }

    if (body.length > MESSAGE_MAX_LENGTH) {
      setError(
        `Messages cannot exceed ${MESSAGE_MAX_LENGTH.toLocaleString()} characters.`,
      );

      return;
    }

    setSending(true);
    setError(null);

    try {
      const result = await sendMessageAction(
        conversationId,
        body,
      );

      if (!result.success) {
        setError(
          result.error ??
            "Your message could not be sent.",
        );

        return;
      }

      setMessageText("");

      await refreshMessages();

      await markAsRead();

      textareaRef.current?.focus();
    } catch (sendError) {
      console.error("Message send failed:", sendError);

      setError(
        getSafeErrorMessage(
          sendError,
          "Your message could not be sent. Please try again.",
        ),
      );
    } finally {
      setSending(false);
    }
  }


  // ========================================
  // 13. KEYBOARD SHORTCUTS
  // ========================================

  function handleComposerKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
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


  // ========================================
  // 14. RENDER
  // ========================================

  return (
    <section
      aria-label="Conversation messages"
      className="mt-4 flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-surface"
    >
      {/* Connection status */}

      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-[11px] text-muted-foreground">
          {connectionState === "connected"
            ? "Live connection"
            : connectionState === "connecting"
              ? "Connecting..."
              : "Reconnecting..."}
        </span>

        {connectionState === "connected" ? (
          <Wifi
            size={14}
            className="text-success"
            aria-label="Connected"
          />
        ) : (
          <WifiOff
            size={14}
            className="text-warning"
            aria-label="Connection unavailable"
          />
        )}
      </div>


      {/* Message history */}

      <div
        className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3 sm:p-5"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <LoaderCircle
              size={24}
              className="animate-spin text-primary"
              aria-label="Loading messages"
            />
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
            <MessageCircle
              size={28}
              className="text-muted-foreground"
            />

            <p className="mt-3 text-sm font-medium">
              Unable to load messages
            </p>

            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              {error}
            </p>

            <button
              type="button"
              onClick={() => {
                setLoading(true);

                void refreshMessages()
                  .then(() => setError(null))
                  .catch((refreshError) => {
                    setError(
                      getSafeErrorMessage(
                        refreshError,
                        "Messages could not be loaded.",
                      ),
                    );
                  })
                  .finally(() => setLoading(false));
              }}
              className="mt-4 rounded-lg bg-secondary px-4 py-2 text-xs font-semibold text-secondary-foreground transition hover:opacity-80"
            >
              Try again
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <MessageCircle size={25} />
            </div>

            <h2 className="mt-4 font-semibold">
              Start the conversation
            </h2>

            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              Send your first message. It will appear here.
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            const previousMessage = messages[index - 1];

            const showDate =
              !previousMessage ||
              !isSameCalendarDay(
                previousMessage.created_at,
                message.created_at,
              );

            const ownMessage =
              message.sender_id === currentUserId;

            return (
              <div key={message.id} className="space-y-4">
                {showDate && (
                  <div className="flex justify-center py-2">
                    <span className="rounded-full bg-surface-muted px-3 py-1 text-[11px] text-muted-foreground">
                      {formatMessageDate(message.created_at)}
                    </span>
                  </div>
                )}

                <MessageBubble
                  message={message}
                  ownMessage={ownMessage}
                  showSender={false}
                  senderName={null}
                />
              </div>
            );
          })
        )}

        <div ref={bottomRef} />
      </div>


      {/* Error feedback */}

      {error && messages.length > 0 && (
        <div
          role="alert"
          className="border-t border-destructive/20 bg-destructive/5 px-4 py-2 text-xs text-destructive"
        >
          {error}
        </div>
      )}


      {/* Composer */}

      <form
        onSubmit={handleSendMessage}
        className="flex items-end gap-2 border-t border-border p-3 sm:p-4"
      >
        <label
          htmlFor="message-composer"
          className="sr-only"
        >
          Write a message
        </label>

        <textarea
          ref={textareaRef}
          id="message-composer"
          value={messageText}
          onChange={(event) => {
            setMessageText(
              event.target.value.slice(0, MESSAGE_MAX_LENGTH),
            );

            if (error) {
              setError(null);
            }
          }}
          onKeyDown={handleComposerKeyDown}
          placeholder="Write a message..."
          rows={1}
          maxLength={MESSAGE_MAX_LENGTH}
          disabled={sending}
          className="max-h-36 min-h-11 flex-1 resize-y rounded-xl border border-input bg-surface-muted px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 disabled:opacity-60"
        />

        <div className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="submit"
            disabled={!messageText.trim() || sending}
            aria-label="Send message"
            className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {sending ? (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            ) : (
              <Send size={18} />
            )}
          </button>

          <span className="text-[9px] text-muted-foreground">
            {messageText.length}/{MESSAGE_MAX_LENGTH}
          </span>
        </div>
      </form>
    </section>
  );
}
