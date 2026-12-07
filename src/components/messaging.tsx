
"use client";

/* ==========================================
   ELORA — MESSAGING COMPONENT
   File #41 — Rose Editorial redesign
   Realtime diagnostic version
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
  CircleAlert,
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
> & {
  deliveryStatus?: "pending";
};

interface MessagingProps {
  conversationId: string;
  currentUserId: string;
  conversationType?: string;
  senderNames?: Record<string, string>;
}

type ConnectionState = "connecting" | "connected" | "disconnected";

const MESSAGE_LIMIT = 100;
const MESSAGE_MAX_LENGTH = 5000;

function formatMessageTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatMessageDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year:
      date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  }).format(date);
}

function isSameCalendarDay(first: string, second: string): boolean {
  const a = new Date(first);
  const b = new Date(second);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getMessageContent(message: MessageItem): string {
  if (message.deleted_at) return "This message was deleted";
  if (message.body?.trim()) return message.body;

  const labels: Record<string, string> = {
    image: "Photo",
    video: "Video",
    audio: "Voice message",
    file: "File attachment",
    system: "Conversation update",
    ai: "Elora AI message",
    text: "Message",
  };

  return labels[message.message_type] ?? "Message";
}

function upsertMessage(
  messages: MessageItem[],
  incoming: MessageItem,
): MessageItem[] {
  const existingIndex = messages.findIndex(
    (message) => message.id === incoming.id,
  );

  const next = [...messages];

  if (existingIndex >= 0) {
    next[existingIndex] = incoming;
  } else {
    next.push(incoming);
  }

  return next.sort(
    (first, second) =>
      new Date(first.created_at).getTime() -
      new Date(second.created_at).getTime(),
  );
}

function MessageBubble({
  message,
  ownMessage,
  showSender,
  senderName,
}: {
  message: MessageItem;
  ownMessage: boolean;
  showSender: boolean;
  senderName?: string;
}) {
  const deleted = Boolean(message.deleted_at);

  return (
    <article
      className={`flex w-full ${ownMessage ? "justify-end" : "justify-start"}`}
    >
      <div
        className={[
          "group max-w-[88%] rounded-[21px] px-3.5 py-2.5 shadow-sm shadow-foreground/[0.025] sm:max-w-[76%] sm:px-4 sm:py-3",
          ownMessage
            ? "rounded-br-[7px] bg-chat-outgoing text-chat-outgoing-foreground"
            : "rounded-bl-[7px] border border-border/80 bg-chat-incoming text-chat-incoming-foreground",
        ].join(" ")}
      >
        {showSender && senderName && (
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-primary">
            {senderName}
          </p>
        )}

        <p
          className={[
            "whitespace-pre-wrap break-words text-[13px] leading-[1.65] sm:text-sm",
            deleted ? "italic opacity-60" : "",
          ].join(" ")}
        >
          {getMessageContent(message)}
        </p>

        <div className="mt-1.5 flex items-center justify-end gap-2">
          <time
            dateTime={message.created_at}
            className="text-[10px] tabular-nums opacity-60"
          >
            {formatMessageTime(message.created_at)}
          </time>

          {ownMessage && !deleted && (
            <span
              className="inline-flex items-center gap-1 text-[10px] opacity-70"
              title={
                message.deliveryStatus === "pending"
                  ? "Sending message"
                  : "Message sent"
              }
            >
              {message.deliveryStatus === "pending" ? (
                <span>Sending…</span>
              ) : (
                <>
                  {message.edited_at && <span>Edited</span>}
                  <Check size={13} strokeWidth={2} aria-label="Sent" />
                </>
              )}
            </span>
          )}

          {!ownMessage && message.edited_at && !deleted && (
            <span className="text-[10px] opacity-60">Edited</span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Messaging({
  conversationId,
  currentUserId,
  conversationType = "direct",
  senderNames = {},
}: MessagingProps) {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("connecting");
  const [error, setError] = useState<string | null>(null);

  const historyRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mountedRef = useRef(true);
  const messageLoadVersionRef = useRef(0);
  const refreshSequenceRef = useRef(0);
  const messageRevisionRef = useRef(0);
  const shouldStickToBottomRef = useRef(true);

  const refreshMessages = useCallback(async () => {
    const loadVersion = messageLoadVersionRef.current;
    const refreshSequence = ++refreshSequenceRef.current;
    const messageRevision = messageRevisionRef.current;
    const supabase = createClient();

    const { data, error: queryError } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, body, message_type, created_at, edited_at, deleted_at",
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_LIMIT);

    if (queryError) throw new Error(queryError.message);

    const ordered = [...(data ?? [])].reverse();

    if (
      mountedRef.current &&
      loadVersion === messageLoadVersionRef.current &&
      refreshSequence === refreshSequenceRef.current &&
      messageRevision === messageRevisionRef.current
    ) {
      setMessages((current) => {
        const refreshedById = new Map(
          ordered.map((message) => [message.id, message]),
        );

        for (const message of current) {
          if (
            message.deliveryStatus === "pending" &&
            !refreshedById.has(message.id)
          ) {
            refreshedById.set(message.id, message);
          }
        }

        return [...refreshedById.values()].sort(
          (first, second) =>
            new Date(first.created_at).getTime() -
            new Date(second.created_at).getTime(),
        );
      });
      setError(null);
    }

    return ordered;
  }, [conversationId]);

  const markAsRead = useCallback(async () => {
    if (document.visibilityState !== "visible") return;

    const result = await markConversationReadAction(conversationId);

    if (!result.success) {
      console.error(
        "[Elora Realtime] Could not update conversation read status:",
        result.error,
      );
    }
  }, [conversationId]);

  useEffect(() => {
    mountedRef.current = true;

    const loadVersion = ++messageLoadVersionRef.current;
    let active = true;

    const supabase = createClient();

    console.info("[Elora Realtime] Initializing conversation:", {
      conversationId,
      currentUserId,
    });

    async function initialize() {
      try {
        await refreshMessages();

        if (!active) return;

        setLoading(false);
        await markAsRead();
      } catch (loadError) {
        console.error(
          "[Elora Realtime] Conversation messages could not be loaded:",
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

    function handleMessageChange(payload: unknown) {
      if (!active) return;

      if (typeof payload !== "object" || payload === null) {
        console.warn(
          "[Elora Realtime] Received an invalid payload:",
          payload,
        );
        return;
      }

      const change = payload as {
        eventType?: string;
        new?: Record<string, unknown>;
        old?: Record<string, unknown>;
      };

      const messageId =
        typeof change.new?.id === "string"
          ? change.new.id
          : typeof change.old?.id === "string"
            ? change.old.id
            : null;

      console.info("[Elora Realtime] Database event received:", {
        conversationId,
        eventType: change.eventType,
        messageId,
        senderId: change.new?.sender_id ?? null,
      });

      if (change.eventType === "DELETE") {
        const deletedId = change.old?.id;

        if (typeof deletedId === "string") {
          messageRevisionRef.current += 1;
          setMessages((current) =>
            current.filter((message) => message.id !== deletedId),
          );
        }

        return;
      }

      const row = change.new;

      if (!row) {
        console.warn(
          "[Elora Realtime] Event did not contain a new row:",
          change,
        );
        return;
      }

      if (
        typeof row.id !== "string" ||
        typeof row.conversation_id !== "string" ||
        typeof row.sender_id !== "string" ||
        typeof row.created_at !== "string"
      ) {
        console.warn(
          "[Elora Realtime] Received a row with an unexpected structure:",
          row,
        );
        return;
      }

      if (row.conversation_id !== conversationId) {
        console.warn(
          "[Elora Realtime] Received an event for another conversation:",
          row.conversation_id,
        );
        return;
      }

      messageRevisionRef.current += 1;
      const message = row as unknown as MessageItem;

      setMessages((current) => upsertMessage(current, message));

      if (change.eventType === "INSERT") {
        void markAsRead();
      }
    }

    const channel = subscribeToConversationMessages(
      supabase,
      conversationId,
      handleMessageChange,
      (status, subscriptionError) => {
        if (!active) return;

        if (subscriptionError) {
          console.error("[Elora Realtime] Subscription error:", {
            conversationId,
            status,
            message: subscriptionError.message,
          });
        }

        console.info("[Elora Realtime] Subscription status:", {
          conversationId,
          status,
          error: subscriptionError
            ? {
                message: subscriptionError.message,
                name: subscriptionError.name,
              }
            : null,
        });

        if (subscriptionError) {
          console.error(
            "[Elora Realtime] Subscription error:",
            subscriptionError,
          );
        }

        if (status === "SUBSCRIBED") {
          setConnectionState("connected");

          void refreshMessages()
            .then(() => markAsRead())
            .catch((refreshError) => {
              console.error(
                "[Elora Realtime] Messages could not be reconciled after reconnect:",
                refreshError,
              );
            });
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
      if (document.visibilityState !== "visible") return;

      console.info(
        "[Elora Realtime] Browser became visible. Refreshing messages.",
        { conversationId },
      );

      void refreshMessages()
        .then(() => markAsRead())
        .catch((visibilityError) => {
          console.error(
            "[Elora Realtime] Could not refresh messages after returning:",
            visibilityError,
          );
        });
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const messageRefreshInterval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;

      void refreshMessages().catch((refreshError) => {
        console.error(
          "[Elora Realtime] Message refresh fallback failed:",
          refreshError,
        );
      });
    }, 5000);

    return () => {
      active = false;
      mountedRef.current = false;

      if (messageLoadVersionRef.current === loadVersion) {
        messageLoadVersionRef.current += 1;
      }

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
      window.clearInterval(messageRefreshInterval);

      console.info("[Elora Realtime] Removing conversation channel:", {
        conversationId,
      });

      void supabase.removeChannel(channel);
    };
  }, [
    conversationId,
    currentUserId,
    markAsRead,
    refreshMessages,
  ]);

  useEffect(() => {
    if (!shouldStickToBottomRef.current) return;

    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  function handleHistoryScroll() {
    const element = historyRef.current;

    if (!element) return;

    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;

    shouldStickToBottomRef.current = distanceFromBottom < 120;
  }

  async function handleSendMessage(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const body = messageText.trim();

    if (!body || sending) return;

    if (body.length > MESSAGE_MAX_LENGTH) {
      setError(
        `Messages cannot exceed ${MESSAGE_MAX_LENGTH.toLocaleString()} characters.`,
      );
      return;
    }

    shouldStickToBottomRef.current = true;
    setSending(true);
    setError(null);
    messageRevisionRef.current += 1;

    const optimisticId = `pending-${crypto.randomUUID()}`;

    const optimisticMessage: MessageItem = {
      id: optimisticId,
      conversation_id: conversationId,
      sender_id: currentUserId,
      body,
      message_type: "text",
      created_at: new Date().toISOString(),
      edited_at: null,
      deleted_at: null,
      deliveryStatus: "pending",
    };

    setMessages((current) =>
      upsertMessage(current, optimisticMessage),
    );

    setMessageText("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      const result = await sendMessageAction(conversationId, body);

      if (!result.success || !result.data) {
        setMessages((current) =>
          current.filter((message) => message.id !== optimisticId),
        );

        setMessageText(body);
        setError(result.error ?? "Your message could not be sent.");
        return;
      }

      const savedMessage: MessageItem = {
        id: result.data.id,
        conversation_id: result.data.conversationId,
        sender_id: result.data.senderId,
        body: result.data.body,
        message_type: result.data.messageType,
        created_at: result.data.createdAt,
        edited_at: result.data.editedAt,
        deleted_at: result.data.deletedAt,
      };

      setMessages((current) =>
        upsertMessage(
          current.filter((message) => message.id !== optimisticId),
          savedMessage,
        ),
      );

      await markAsRead();

      textareaRef.current?.focus();
    } catch (sendError) {
      setMessages((current) =>
        current.filter((message) => message.id !== optimisticId),
      );

      setMessageText(body);

      console.error("[Elora] Message send failed:", sendError);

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

  function handleComposerChange(value: string) {
    setMessageText(value.slice(0, MESSAGE_MAX_LENGTH));

    if (error) setError(null);

    const textarea = textareaRef.current;

    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`;
    }
  }

  const connectionLabel =
    connectionState === "connected"
      ? "Live connection"
      : connectionState === "connecting"
        ? "Connecting"
        : "Reconnecting";

  return (
    <section
      aria-label="Conversation messages"
      className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-surface shadow-none sm:mt-5 sm:min-h-[440px] sm:rounded-[26px] sm:border sm:border-border/80 sm:shadow-sm sm:shadow-foreground/[0.035]"
    >
      <div className="hidden items-center justify-between border-b border-border/70 bg-surface/80 px-4 py-3 sm:flex sm:px-5">
        <div className="flex items-center gap-2.5">
          <span
            className={[
              "size-2 rounded-full",
              connectionState === "connected"
                ? "bg-success"
                : connectionState === "connecting"
                  ? "animate-pulse bg-warning"
                  : "bg-destructive",
            ].join(" ")}
          />

          <span className="text-[11px] font-medium text-muted-foreground">
            {connectionLabel}
          </span>
        </div>

        {connectionState === "connected" ? (
          <Wifi
            size={15}
            className="text-success"
            strokeWidth={1.8}
            aria-label="Connected"
          />
        ) : (
          <WifiOff
            size={15}
            className="text-muted-foreground"
            strokeWidth={1.8}
            aria-label="Connection unavailable"
          />
        )}
      </div>

      <div
        ref={historyRef}
        onScroll={handleHistoryScroll}
        className="min-h-[300px] flex-1 space-y-4 overflow-y-auto overscroll-contain bg-surface px-3 py-5 sm:px-6 sm:py-6"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <div className="flex items-center gap-3 rounded-full border border-border/70 bg-surface/90 px-4 py-2.5 text-xs text-muted-foreground shadow-sm">
              <LoaderCircle
                size={16}
                className="animate-spin text-primary"
              />
              Loading your conversation
            </div>
          </div>
        ) : error && messages.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-destructive/8 text-destructive">
              <CircleAlert size={22} />
            </div>

            <h2 className="mt-4 text-sm font-semibold text-foreground">
              Unable to load messages
            </h2>

            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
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
              className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Try again
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-4 text-center">
            <div className="relative flex size-[66px] items-center justify-center rounded-[22px] border border-primary/10 bg-primary/[0.07] text-primary">
              <MessageCircle size={28} strokeWidth={1.6} />
              <span className="absolute -bottom-1 -right-1 size-4 rounded-full border-[3px] border-surface bg-primary/70" />
            </div>

            <h2 className="mt-5 text-sm font-semibold tracking-tight text-foreground">
              A little space for a conversation
            </h2>

            <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
              Send the first message. Your conversation will grow here.
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            const previous = messages[index - 1];

            const showDate =
              !previous ||
              !isSameCalendarDay(
                previous.created_at,
                message.created_at,
              );

            const ownMessage = message.sender_id === currentUserId;

            const showSender =
              conversationType === "group" && !ownMessage;

            return (
              <div key={message.id} className="space-y-3">
                {showDate && (
                  <div className="flex justify-center py-2">
                    <span className="rounded-full border border-border/70 bg-surface/90 px-3.5 py-1.5 text-[10px] font-medium tracking-wide text-muted-foreground shadow-sm">
                      {formatMessageDate(message.created_at)}
                    </span>
                  </div>
                )}

                <MessageBubble
                  message={message}
                  ownMessage={ownMessage}
                  showSender={showSender}
                  senderName={
                    senderNames[message.sender_id] ?? "Member"
                  }
                />
              </div>
            );
          })
        )}

        <div ref={bottomRef} />
      </div>

      {error && messages.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 border-t border-destructive/15 bg-destructive/[0.045] px-4 py-2.5 text-xs text-destructive sm:px-5"
        >
          <CircleAlert size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSendMessage}
        className="border-t border-border/70 bg-surface/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4"
      >
        <label htmlFor="message-composer" className="sr-only">
          Write a message
        </label>

        <div className="flex items-end gap-2 rounded-[20px] border border-input bg-surface-muted/65 p-1.5 transition focus-within:border-primary/45 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/[0.07]">
          <textarea
            ref={textareaRef}
            id="message-composer"
            value={messageText}
            onChange={(event) =>
              handleComposerChange(event.target.value)
            }
            onKeyDown={handleComposerKeyDown}
            placeholder="Write a message..."
            rows={1}
            maxLength={MESSAGE_MAX_LENGTH}
            disabled={sending}
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-3 py-2.5 text-[13px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/80 disabled:opacity-60 sm:text-sm"
          />

          <button
            type="submit"
            disabled={!messageText.trim() || sending}
            aria-label="Send message"
            className="mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-primary text-primary-foreground shadow-sm shadow-primary/15 transition hover:-translate-y-0.5 hover:opacity-90 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {sending ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Send size={17} strokeWidth={1.9} />
            )}
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between px-1">
          <p className="text-[10px] text-muted-foreground">
            Press{" "}
            <kbd className="rounded border border-border bg-surface-muted px-1 py-0.5 font-sans">
              Enter
            </kbd>{" "}
            to send
            <span className="mx-1">·</span>
            <kbd className="rounded border border-border bg-surface-muted px-1 py-0.5 font-sans">
              Shift + Enter
            </kbd>{" "}
            for a new line
          </p>

          <span
            className={[
              "text-[10px] tabular-nums",
              messageText.length > MESSAGE_MAX_LENGTH * 0.9
                ? "text-warning"
                : "text-muted-foreground/70",
            ].join(" ")}
          >
            {messageText.length.toLocaleString()}/
            {MESSAGE_MAX_LENGTH.toLocaleString()}
          </span>
        </div>
      </form>
    </section>
  );
}
