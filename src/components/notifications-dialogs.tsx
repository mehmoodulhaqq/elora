
"use client";

/* ==========================================
   ELORA — NOTIFICATIONS AND DIALOGS
   File #17
   ========================================== */

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";

import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  MessageCircle,
  Phone,
  UserPlus,
  Users,
  X,
  Image,
  AlertTriangle,
} from "lucide-react";

import { formatDistanceToNow } from "date-fns";


// ==========================================
// 1. NOTIFICATION TYPES
// ==========================================

export type NotificationCategory =
  | "message"
  | "call"
  | "missed_call"
  | "friend_request"
  | "group_invite"
  | "story";

export interface AppNotification {
  id: string;
  category: NotificationCategory;

  title: string;
  description: string;

  createdAt: string;

  readAt: string | null;

  avatarUrl?: string | null;
  avatarFallback?: string;

  href?: string;
}


// ==========================================
// 2. NOTIFICATION ICONS
// ==========================================

function getNotificationIcon(category: NotificationCategory) {
  switch (category) {
    case "message":
      return MessageCircle;

    case "call":
    case "missed_call":
      return Phone;

    case "friend_request":
      return UserPlus;

    case "group_invite":
      return Users;

    case "story":
      return Image;

    default:
      return Bell;
  }
}


// ==========================================
// 3. NOTIFICATION TIME
// ==========================================

function getRelativeTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return formatDistanceToNow(date, {
    addSuffix: true,
  });
}


// ==========================================
// 4. DIALOG PROPS
// ==========================================

interface AppDialogProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;

  onClose: () => void;

  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
}


// ==========================================
// 5. REUSABLE APP DIALOG
// ==========================================

export function AppDialog({
  open,
  title,
  description,
  children,
  onClose,
  footer,
  width = "md",
}: AppDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousActiveElement =
      document.activeElement as HTMLElement | null;

    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );

      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-2xl",
  }[width];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`w-full ${widthClass} max-h-[85vh] overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-xl outline-none sm:p-6`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-semibold text-foreground"
            >
              {title}
            </h2>

            {description && (
              <p
                id={descriptionId}
                className="mt-1 text-sm text-muted-foreground"
              >
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <X size={19} />
          </button>
        </div>

        <div>{children}</div>

        {footer && (
          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}


// ==========================================
// 6. CONFIRMATION DIALOG
// ==========================================

interface ConfirmDialogProps {
  open: boolean;

  title: string;
  description: string;

  confirmLabel?: string;
  cancelLabel?: string;

  destructive?: boolean;
  loading?: boolean;

  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AppDialog
      open={open}
      title={title}
      description={description}
      onClose={onCancel}
      width="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={[
              "rounded-lg px-4 py-2 text-sm font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
              destructive
                ? "bg-destructive text-white hover:opacity-90"
                : "bg-primary text-primary-foreground hover:opacity-90",
            ].join(" ")}
          >
            {loading ? "Please wait..." : confirmLabel}
          </button>
        </>
      }
    >
      {destructive && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-3">
          <AlertTriangle
            size={20}
            className="mt-0.5 shrink-0 text-destructive"
          />

          <p className="text-sm text-foreground">
            This action may not be reversible. Review its
            consequences before continuing.
          </p>
        </div>
      )}
    </AppDialog>
  );
}


// ==========================================
// 7. NOTIFICATION CENTER PROPS
// ==========================================

interface NotificationCenterProps {
  open: boolean;

  notifications: readonly AppNotification[];

  loading?: boolean;

  onClose: () => void;

  onNotificationOpen: (
    notification: AppNotification,
  ) => void;

  onMarkRead: (notificationId: string) => void;

  onMarkAllRead: () => void;
}


// ==========================================
// 8. NOTIFICATION CARD
// ==========================================

interface NotificationCardProps {
  notification: AppNotification;
  onOpen: () => void;
}

function NotificationCard({
  notification,
  onOpen,
}: NotificationCardProps) {
  const Icon = getNotificationIcon(notification.category);
  const unread = !notification.readAt;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={[
        "flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors",
        "hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        unread ? "bg-primary/[0.045]" : "bg-transparent",
      ].join(" ")}
    >
      <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-secondary-foreground">
        {notification.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={notification.avatarUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          notification.avatarFallback ? (
            <span className="text-sm font-semibold">
              {notification.avatarFallback}
            </span>
          ) : (
            <Icon size={19} />
          )
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">
            {notification.title}
          </p>

          {unread && (
            <span
              className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
              aria-label="Unread"
            />
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {notification.description}
        </p>

        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <Clock size={12} />
          {getRelativeTime(notification.createdAt)}
        </p>
      </div>
    </button>
  );
}


// ==========================================
// 9. NOTIFICATION CENTER
// ==========================================

export function NotificationCenter({
  open,
  notifications,
  loading = false,
  onClose,
  onNotificationOpen,
  onMarkRead,
  onMarkAllRead,
}: NotificationCenterProps) {
  const unreadCount = notifications.filter(
    (notification) => !notification.readAt,
  ).length;

  useEffect(() => {
    if (!open) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/30 sm:bg-transparent"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-center-title"
        className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-20 sm:w-[min(420px,calc(100vw-2rem))] sm:rounded-2xl"
      >
        {/* Header */}

        <div className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <h2
              id="notification-center-title"
              className="font-semibold text-foreground"
            >
              Notifications
            </h2>

            <p className="mt-0.5 text-xs text-muted-foreground">
              {unreadCount > 0
                ? `${unreadCount} unread`
                : "You're all caught up"}
            </p>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                aria-label="Mark all notifications as read"
                title="Mark all as read"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <CheckCheck size={18} />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <X size={19} />
            </button>
          </div>
        </div>


        {/* Notification list */}

        <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-3 p-3" aria-label="Loading notifications">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex gap-3">
                  <div className="size-11 animate-pulse rounded-full bg-surface-muted" />

                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-surface-muted" />
                    <div className="h-3 w-full animate-pulse rounded bg-surface-muted" />
                    <div className="h-2 w-1/4 animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Bell size={25} />
              </div>

              <h3 className="font-semibold text-foreground">
                All quiet here
              </h3>

              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                When you receive messages, calls or other
                updates, they'll appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {notifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onOpen={() => {
                    if (!notification.readAt) {
                      onMarkRead(notification.id);
                    }

                    onNotificationOpen(notification);
                    onClose();
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}

        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <span className="text-xs text-muted-foreground">
            Your recent activity
          </span>

          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Check size={13} />
            Synced with Elora
          </span>
        </div>
      </section>
    </div>
  );
}
