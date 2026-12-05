
"use client";

/* ==========================================
   ELORA — APPLICATION SHELL
   File #18
   ========================================== */

import { useState, type ReactNode } from "react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  Bell,
  MessageCircle,
  Phone,
  CircleDot,
  UserRound,
  Search,
  Settings,
  ChevronRight,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  NotificationCenter,
  type AppNotification,
} from "@/components/notifications-dialogs";


// ==========================================
// 1. NAVIGATION CONFIGURATION
// ==========================================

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
    label: "Profile & Settings",
    href: "/profile",
    icon: UserRound,
    description: "Your account and preferences",
  },
] as const;


// ==========================================
// 2. COMPONENT PROPS
// ==========================================

interface AppShellProps {
  children: ReactNode;

  notifications?: readonly AppNotification[];

  notificationsLoading?: boolean;

  onNotificationOpen?: (
    notification: AppNotification,
  ) => void;

  onNotificationRead?: (
    notificationId: string,
  ) => void;

  onMarkAllNotificationsRead?: () => void;
}


// ==========================================
// 3. NAVIGATION LINK
// ==========================================

interface NavigationLinkProps {
  item: NavigationItem;
  active: boolean;
  mobile?: boolean;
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
          "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 transition-colors",
          active
            ? "bg-nav-active text-primary"
            : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        ].join(" ")}
      >
        <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />

        <span className="max-w-full truncate text-[11px] font-medium">
          {item.label === "Profile & Settings"
            ? "Profile"
            : item.label}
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
        "group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors",
        active
          ? "bg-nav-active text-primary"
          : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
      ].join(" ")}
    >
      <Icon
        size={20}
        strokeWidth={active ? 2.4 : 1.9}
        className="shrink-0"
      />

      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {item.label}
      </span>

      {active && (
        <ChevronRight
          size={16}
          className="shrink-0 opacity-70"
        />
      )}
    </Link>
  );
}


// ==========================================
// 4. PAGE TITLE HELPER
// ==========================================

function getCurrentPage(pathname: string): NavigationItem {
  const matchedItem = NAVIGATION_ITEMS.find(
    (item) =>
      pathname === item.href ||
      pathname.startsWith(`${item.href}/`),
  );

  return matchedItem ?? NAVIGATION_ITEMS[0];
}


// ==========================================
// 5. APPLICATION SHELL
// ==========================================

export default function AppShell({
  children,

  notifications = [],

  notificationsLoading = false,

  onNotificationOpen,
  onNotificationRead,
  onMarkAllNotificationsRead,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [notificationsOpen, setNotificationsOpen] =
    useState(false);

  const currentPage = getCurrentPage(pathname);

  const unreadCount = notifications.filter(
    (notification) => !notification.readAt,
  ).length;


  // ========================================
  // 6. OPEN NOTIFICATION
  // ========================================

  function handleNotificationOpen(
    notification: AppNotification,
  ) {
    onNotificationOpen?.(notification);

    if (notification.href) {
      router.push(notification.href);
    }
  }


  // ========================================
  // 7. RENDER
  // ========================================

  return (
    <div className="flex min-h-screen bg-background text-foreground">

      {/* ==================================
          DESKTOP SIDEBAR
      ================================== */}

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-border bg-sidebar lg:flex">

        {/* Branding */}

        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-border px-6">

          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <MessageCircle size={22} />
          </div>

          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Elora
            </h1>

            <p className="text-[11px] text-muted-foreground">
              Stay connected
            </p>
          </div>

        </div>


        {/* Main navigation */}

        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-2 overflow-y-auto p-4"
        >
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Main menu
          </p>

          {NAVIGATION_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            return (
              <NavigationLink
                key={item.href}
                item={item}
                active={active}
              />
            );
          })}
        </nav>


        {/* Sidebar footer */}

        <div className="border-t border-border p-4">

          <Link
            href="/profile"
            className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-surface-muted"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <UserRound size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                Profile & Settings
              </p>

              <p className="truncate text-xs text-muted-foreground">
                Manage your account
              </p>
            </div>

            <Settings
              size={17}
              className="shrink-0 text-muted-foreground"
            />
          </Link>

          <p className="mt-3 text-center text-[10px] text-muted-foreground">
            Elora · Stay connected
          </p>

        </div>

      </aside>


      {/* ==================================
          MAIN APPLICATION AREA
      ================================== */}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[260px]">

        {/* ==================================
            TOP HEADER
        ================================== */}

        <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6 lg:h-[76px] lg:px-8">

          {/* Current screen */}

          <div className="flex min-w-0 items-center gap-3">

            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">
                {currentPage.label}
              </h2>

              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {currentPage.description}
              </p>
            </div>

          </div>


          {/* Header actions */}

          <div className="flex shrink-0 items-center gap-2">

            {/* Search shortcut placeholder */}

            <button
              type="button"
              aria-label="Search"
              title="Search"
              disabled
              className="flex size-10 items-center justify-center rounded-xl text-muted-foreground opacity-50"
            >
              <Search size={19} />
            </button>


            {/* Notifications */}

            <button
              type="button"
              onClick={() =>
                setNotificationsOpen(true)
              }
              aria-label={
                unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : "Notifications"
              }
              aria-expanded={notificationsOpen}
              title="Notifications"
              className="relative flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>


            {/* Profile shortcut */}

            <Link
              href="/profile"
              aria-label="Open profile and settings"
              title="Profile and settings"
              className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition-colors hover:bg-nav-active"
            >
              <UserRound size={19} />
            </Link>

          </div>

        </header>


        {/* ==================================
            SCREEN CONTENT
        ================================== */}

        <main className="min-w-0 flex-1 pb-24 lg:pb-0">
          {children}
        </main>


        {/* ==================================
            MOBILE BOTTOM NAVIGATION
        ================================== */}

        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-border bg-surface/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md lg:hidden"
        >
          {NAVIGATION_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            return (
              <NavigationLink
                key={item.href}
                item={item}
                active={active}
                mobile
              />
            );
          })}
        </nav>

      </div>


      {/* ==================================
          NOTIFICATION CENTER
      ================================== */}

      <NotificationCenter
        open={notificationsOpen}
        notifications={notifications}
        loading={notificationsLoading}
        onClose={() => setNotificationsOpen(false)}
        onNotificationOpen={handleNotificationOpen}
        onMarkRead={(notificationId) =>
          onNotificationRead?.(notificationId)
        }
        onMarkAllRead={() =>
          onMarkAllNotificationsRead?.()
        }
      />

    </div>
  );
}
