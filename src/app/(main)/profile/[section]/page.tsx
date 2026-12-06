
/* ==========================================
   ELORA — LEGACY PROFILE SECTION ROUTE
   File #53
   ========================================== */

import { notFound, redirect } from "next/navigation";

// ==========================================
// 1. ROUTE CONFIGURATION
// ==========================================

interface ProfileSectionPageProps {
  params: Promise<{
    section: string;
  }>;
}

const PROFILE_SECTIONS = [
  "settings",
  "account",
  "appearance",
  "privacy",
  "notifications",
] as const;

// ==========================================
// 2. PAGE
// ==========================================

export default async function ProfileSectionPage({
  params,
}: ProfileSectionPageProps) {
  const { section } = await params;

  if (
    !PROFILE_SECTIONS.includes(
      section as (typeof PROFILE_SECTIONS)[number],
    )
  ) {
    notFound();
  }

  redirect("/profile/settings");
}
