
import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

/* ==========================================
   ELORA — APPLICATION METADATA
   ========================================== */

export const metadata: Metadata = {
  applicationName: "Elora",

  title: {
    default: "Elora",
    template: "%s | Elora",
  },

  description:
    "Elora is a place to connect, communicate and share moments with the people who matter.",

  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
  },

  robots: {
    index: true,
    follow: true,
  },
};

/* ==========================================
   ROOT APPLICATION LAYOUT
   ========================================== */

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({
  children,
}: Readonly<RootLayoutProps>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased selection:bg-primary/20 selection:text-foreground">
        {children}
      </body>
    </html>
  );
}
