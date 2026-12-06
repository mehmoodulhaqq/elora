"use client";

/* ==========================================
   ELORA — NOTIFICATIONS AND DIALOGS
   File #17 — Rose Editorial redesign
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
  Image as ImageIcon,
  AlertTriangle,
} from "lucide-react";

import { formatDistanceToNow } from "date-fns";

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

function getNotificationIcon(category: NotificationCategory): ReactNode {
  switch (category) {
    case "message":
      return <MessageCircle size={18} strokeWidth={1.8} />;
    case "call":
    case "missed_call":
      return <Phone size={18} strokeWidth={1.8} />;
    case "friend_request":
      return <UserPlus size={18} strokeWidth={1.8} />;
    case "group_invite":
      return <Users size={18} strokeWidth={1.8} />;
    case "story":
      return <ImageIcon size={18} strokeWidth={1.8} />;
    default:
      return <Bell size={18} strokeWidth={1.8} />;
  }
}

function getRelativeTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  return formatDistanceToNow(date, { addSuffix: true });
}

interface AppDialogProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
}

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

    const previousActiveElement = document.activeElement as HTMLElement | null;

    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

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
      } else if (!event.shiftKey && document.activeElement === last) {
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 backdrop-blur-[3px] sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={[
          "max-h-[min(88vh,760px)] w-full overflow-y-auto rounded-[25px]",
          "border border-border/80 bg-surface p-5 shadow-2xl shadow-black/15 outline-none sm:p-6",
          widthClass,
        ].join(" ")}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-[17px] font-semibold tracking-tight text-foreground"
            >
              {title}
            </h2>

            {description && (
              <p
                id={descriptionId}
                className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
              >
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        <div>{children}</div>

        {footer && (
          <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-border/75 pt-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==========================================
   CONFIRMATION DIALOG
   ========================================== */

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
            className="min-h-10 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={[
              "min-h-10 rounded-xl px-4 py-2 text-xs font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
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
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.045] p-4">
          <AlertTriangle
            size={19}
            className="mt-0.5 shrink-0 text-destructive"
            strokeWidth={1.8}
          />
          <p className="text-xs leading-relaxed text-foreground">
            This action may not be reversible. Review its consequences before
            continuing.
          </p>
        </div>
      )}
    </AppDialog>
  );
}

/* ==========================================
   NOTIFICATION CENTER
   ========================================== */

interface NotificationCenterProps {
  open: boolean;
  notifications: readonly AppNotification[];
  unreadCount?: number;
  loading?: boolean;
  onClose: () => void;
  onNotificationOpen: (notification: AppNotification) => void;
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
}

interface NotificationCardProps {
  notification: AppNotification;
  onOpen: () => void;
}

function NotificationCard({
  notification,
  onOpen,
}: NotificationCardProps) {
  const unread = !notification.readAt;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={[
        "flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        unread
          ? "bg-primary/[0.055] hover:bg-primary/[0.09]"
          : "hover:bg-surface-muted/75",
      ].join(" ")}
    >
      <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-border/60 bg-secondary text-secondary-foreground">
        {notification.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={notification.avatarUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : notification.avatarFallback ? (
          <span className="text-xs font-semibold">
            {notification.avatarFallback}
          </span>
        ) : (
          getNotificationIcon(notification.category)
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold leading-relaxed text-foreground">
            {notification.title}
          </p>

          {unread && (
            <span
              className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
              aria-label="Unread"
            />
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-[11px] leading-[1.55] text-muted-foreground">
          {notification.description}
        </p>

        <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground/80">
          <Clock size={11} strokeWidth={1.8} />
          {getRelativeTime(notification.createdAt)}
        </p>
      </div>
    </button>
  );
}

export function NotificationCenter({
  open,
  notifications,
  unreadCount: unreadCountProp,
  loading = false,
  onClose,
  onNotificationOpen,
  onMarkRead,
  onMarkAllRead,
}: NotificationCenterProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  const unreadCount = unreadCountProp ?? notifications.filter(
    (notification) => !notification.readAt,
  ).length;

  useEffect(() => {
    if (!open) return;

    const previousActiveElement = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
      } else if (!event.shiftKey && document.activeElement === last) {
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

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/25 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-none"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={[
          "absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden",
          "rounded-t-[26px] border border-border/80 bg-surface shadow-2xl shadow-black/15 outline-none",
          "sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-[82px] sm:max-h-[min(650px,calc(100dvh-110px))]",
          "sm:w-[min(420px,calc(100vw-2rem))] sm:rounded-[23px]",
        ].join(" ")}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border/75 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/[0.09] text-primary">
              <Bell size={17} strokeWidth={1.8} />
            </div>

            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-[14px] font-semibold tracking-tight text-foreground"
              >
                Notifications
              </h2>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                  : "You're all caught up"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                aria-label="Mark all notifications as read"
                title="Mark all as read"
                className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CheckCheck size={17} strokeWidth={1.8} />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          </div>
        </div>

        {/* Notification list */}
        <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto p-2.5 sm:p-3">
          {loading ? (
            <div
              className="space-y-3 p-2"
              aria-label="Loading notifications"
            >
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex gap-3">
                  <div className="size-10 animate-pulse rounded-[14px] bg-surface-muted" />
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
              <div className="flex size-14 items-center justify-center rounded-[20px] bg-primary/[0.08] text-primary">
                <Bell size={23} strokeWidth={1.6} />
              </div>

              <h3 className="mt-4 text-[13px] font-semibold text-foreground">
                All quiet here
              </h3>

              <p className="mt-1.5 max-w-[250px] text-[11px] leading-relaxed text-muted-foreground">
                Messages, calls, friend requests, and other activity will
                appear here.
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
        <div className="flex items-center justify-between border-t border-border/75 px-4 py-3 sm:px-5">
          <span className="text-[10px] text-muted-foreground">
            Recent activity
          </span>

          <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Check size={12} strokeWidth={1.8} />
            {unreadCount > 0 ? "Stay up to date" : "You're up to date"}
          </span>
        </div>
      </section>
    </div>
  );
}
