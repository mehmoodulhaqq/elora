"use client";

/* ==========================================
   ELORA — APPLICATION SHELL
   File #18 — Rose Editorial redesign
   ========================================== */

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  MessageCircle,
  Phone,
  CircleDot,
  UserRound,
  Settings,
  ChevronRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  NotificationCenter,
  type AppNotification,
  type NotificationCategory,
} from "@/components/notifications-dialogs";
import PushRegistration from "@/components/push-registration";
import { createClient } from "@/lib/supabase/client";
import { subscribeToUserNotifications } from "@/lib/supabase/realtime";
import type { AppNotificationRecord } from "@/types";

interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    label: "Chats",
    href: "/chats",
    icon: MessageCircle,
    description: "Your conversations",
  },
  {
    label: "Calls",
    href: "/calls",
    icon: Phone,
    description: "Audio and video calls",
  },
  {
    label: "Updates",
    href: "/updates",
    icon: CircleDot,
    description: "Stories and friends",
  },
  {
    label: "Profile",
    href: "/profile",
    icon: UserRound,
    description: "Your personal profile",
  },
] as const;

interface AppShellProps {
  children: ReactNode;
  userId: string;
}

function mapNotification(record: AppNotificationRecord): AppNotification {
  const category: NotificationCategory = record.notification_type;
  let href: string | undefined;

  if (record.entity_id) {
    const entityId = encodeURIComponent(record.entity_id);

    switch (record.entity_type) {
      case "conversation":
        href = `/chats/${entityId}`;
        break;
      case "call":
        href = `/calls/${entityId}`;
        break;
      case "story":
        href = `/updates/${entityId}`;
        break;
    }
  }

  if (!href && (category === "friend_request" || category === "group_invite")) {
    href =
      category === "group_invite" && record.entity_id
        ? `/chats/${encodeURIComponent(record.entity_id)}`
        : "/profile";
  }

  return {
    id: record.id,
    category,
    title: record.title,
    description: record.description ?? "",
    createdAt: record.created_at,
    readAt: record.read_at,
    href,
  };
}

interface NavigationLinkProps {
  item: NavigationItem;
  active: boolean;
  mobile?: boolean;
}

function isPathActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavigationLink({
  item,
  active,
  mobile = false,
}: NavigationLinkProps) {
  const Icon = item.icon;

  if (mobile) {
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={[
          "flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2 transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active
            ? "bg-nav-active text-primary"
            : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        ].join(" ")}
      >
        <Icon
          size={21}
          strokeWidth={active ? 2.2 : 1.8}
          aria-hidden="true"
        />
        <span className="max-w-full truncate text-[10px] font-semibold">
          {item.label}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.description}
      className={[
        "group flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-nav-active text-primary"
          : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
      ].join(" ")}
    >
      <Icon
        size={19}
        strokeWidth={active ? 2.2 : 1.8}
        className="shrink-0"
        aria-hidden="true"
      />

      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
        {item.label}
      </span>

      {active && (
        <ChevronRight
          size={15}
          className="shrink-0 opacity-65"
          aria-hidden="true"
        />
      )}
    </Link>
  );
}

function getCurrentPage(pathname: string): NavigationItem {
  return (
    NAVIGATION_ITEMS.find((item) => isPathActive(pathname, item.href)) ??
    NAVIGATION_ITEMS[0]
  );
}

export default function AppShell({
  children,
  userId,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Individual conversation screens use a dedicated full-screen
  // layout on mobile. The AI chat route is excluded.
  const isMobileConversation =
    /^\/chats\/[^/]+$/.test(pathname) && pathname !== "/chats/ai";

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadNotifications() {
      try {
        const [listResult, unreadResult] = await Promise.all([
          supabase
            .from("notifications")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(30),

          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .is("read_at", null),
        ]);

        if (!active) return;

        if (listResult.error || unreadResult.error) {
          console.error(
            "Notification list could not be refreshed:",
            listResult.error ?? unreadResult.error,
          );
        } else {
          setNotifications((listResult.data ?? []).map(mapNotification));
          setUnreadCount(unreadResult.count ?? 0);
        }
      } catch (error) {
        if (!active) return;

        console.error(
          "Notification list could not be refreshed:",
          error,
        );
      } finally {
        if (active) {
          setNotificationsLoading(false);
        }
      }
    }

    const channel = subscribeToUserNotifications(
      supabase,
      userId,
      () => void loadNotifications(),
    );

    const notificationRefreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    }, 10000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    void loadNotifications();

    return () => {
      active = false;
      window.clearInterval(notificationRefreshInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const currentPage = getCurrentPage(pathname);

  function handleNotificationOpen(notification: AppNotification) {
    if (notification.href) {
      router.push(notification.href);
    }
  }

  async function markNotificationRead(notificationId: string) {
    const notification = notifications.find(
      (item) => item.id === notificationId,
    );

    if (!notification || notification.readAt) return;

    const readAt = new Date().toISOString();

    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, readAt } : item,
      ),
    );

    setUnreadCount((count) => Math.max(0, count - 1));

    const { error } = await createClient()
      .from("notifications")
      .update({ read_at: readAt })
      .eq("id", notificationId)
      .eq("user_id", userId)
      .is("read_at", null);

    if (error) {
      console.error(
        "Notification could not be marked as read:",
        error,
      );

      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId
            ? { ...item, readAt: null }
            : item,
        ),
      );

      setUnreadCount((count) => count + 1);
    }
  }

  async function markAllNotificationsRead() {
    const readAt = new Date().toISOString();
    const previousUnread = unreadCount;
    const previousNotifications = notifications;

    setNotifications((current) =>
      current.map((item) => ({
        ...item,
        readAt: item.readAt ?? readAt,
      })),
    );

    setUnreadCount(0);

    const { error } = await createClient()
      .from("notifications")
      .update({ read_at: readAt })
      .eq("user_id", userId)
      .is("read_at", null);

    if (error) {
      console.error(
        "Notifications could not be marked as read:",
        error,
      );

      setNotifications(previousNotifications);
      setUnreadCount(previousUnread);
    }
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-border/80 bg-sidebar lg:flex">
        <div className="flex h-[82px] shrink-0 items-center gap-3 border-b border-border/80 px-6">
          <div className="flex size-10 items-center justify-center rounded-[15px] bg-primary text-primary-foreground shadow-sm shadow-primary/20">
            <MessageCircle
              size={21}
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <p className="text-[21px] font-semibold tracking-[-0.055em] text-foreground">
              Elora
            </p>

            <p className="mt-[-2px] text-[9px] font-semibold tracking-[0.15em] text-muted-foreground">
              STAY CONNECTED
            </p>
          </div>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-1.5 overflow-y-auto px-4 py-7"
        >
          <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[0.17em] text-muted-foreground/75">
            Workspace
          </p>

          {NAVIGATION_ITEMS.map((item) => (
            <NavigationLink
              key={item.href}
              item={item}
              active={isPathActive(pathname, item.href)}
            />
          ))}
        </nav>

        <div className="border-t border-border/80 p-4">
          <p className="mb-3 px-2 text-[9px] font-bold uppercase tracking-[0.17em] text-muted-foreground/75">
            Account
          </p>

          <Link
            href="/profile/settings"
            aria-current={
              isPathActive(pathname, "/profile/settings")
                ? "page"
                : undefined
            }
            className={[
              "flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isPathActive(pathname, "/profile/settings")
                ? "bg-nav-active text-primary"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            ].join(" ")}
          >
            <Settings
              size={19}
              strokeWidth={1.8}
              aria-hidden="true"
            />

            <span className="flex-1 text-[13px] font-semibold">
              Settings
            </span>

            <ChevronRight
              size={15}
              className="opacity-50"
              aria-hidden="true"
            />
          </Link>

          <p className="mt-5 text-center text-[10px] text-muted-foreground/70">
            A space for your people
          </p>
        </div>
      </aside>

      {/* Main application */}
      <div className="flex min-h-dvh min-w-0 flex-col lg:pl-[264px]">
        {/* Global header: hidden on mobile conversation screens */}
        <header
          className={[
            "sticky top-0 z-30 h-[66px] shrink-0 items-center justify-between gap-4 border-b border-border/75 bg-surface/90 px-4 backdrop-blur-xl sm:h-[72px] sm:px-6 lg:px-8",
            isMobileConversation ? "hidden lg:flex" : "flex",
          ].join(" ")}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary lg:hidden">
              <MessageCircle
                size={19}
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0">
              <p className="text-[17px] font-semibold tracking-[-0.035em] text-foreground">
                Elora
              </p>

              <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                {currentPage.label}
                <span className="mx-1 opacity-50">·</span>
                {currentPage.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={
                unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : "Notifications"
              }
              aria-expanded={notificationsOpen}
              title="Notifications"
              className="relative flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Bell
                size={19}
                strokeWidth={1.8}
                aria-hidden="true"
              />

              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-surface bg-destructive px-1 text-[9px] font-bold leading-none text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            <Link
              href="/profile"
              aria-label="Open profile"
              title="Profile"
              className="flex size-10 items-center justify-center rounded-xl border border-border/80 bg-surface-muted/70 text-muted-foreground transition-colors hover:border-primary/25 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <UserRound
                size={18}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </Link>
          </div>
        </header>

        {/* Conversation pages occupy the available mobile viewport.
            Other pages retain the normal bottom-navigation spacing. */}
        <main
          className={[
            "min-w-0 flex-1",
            isMobileConversation
              ? "pb-0"
              : "pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0",
          ].join(" ")}
        >
          {children}
        </main>

        {/* Mobile navigation: hidden inside individual conversations */}
        <nav
          aria-label="Mobile navigation"
          className={[
            "inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-border/80 bg-surface/95 px-2 pt-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(40,20,30,0.035)] backdrop-blur-xl lg:hidden",
            isMobileConversation ? "hidden" : "fixed",
          ].join(" ")}
        >
          {NAVIGATION_ITEMS.map((item) => (
            <NavigationLink
              key={item.href}
              item={item}
              active={isPathActive(pathname, item.href)}
              mobile
            />
          ))}
        </nav>
      </div>

      {/* Global browser push-notification registration */}
      <PushRegistration userId={userId} />

      <NotificationCenter
        open={notificationsOpen}
        notifications={notifications}
        unreadCount={unreadCount}
        loading={notificationsLoading}
        onClose={() => setNotificationsOpen(false)}
        onNotificationOpen={handleNotificationOpen}
        onMarkRead={(notificationId) =>
          void markNotificationRead(notificationId)
        }
        onMarkAllRead={() => void markAllNotificationsRead()}
      />
    </div>
  );
}
