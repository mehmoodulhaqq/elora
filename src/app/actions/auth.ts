
"use server";

import { createClient } from "@/lib/supabase/server";

import type { ActionResult } from "@/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function resendSignupVerification(
  email: string,
): Promise<ActionResult> {
  const cleanEmail = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(cleanEmail)) {
    return {
      success: false,
      error: "Please enter a valid email address.",
    };
  }

  try {
    const supabase = await createClient();

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const emailRedirectTo = new URL(
      "/auth/callback?next=%2Fonboarding",
      appUrl,
    ).toString();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: cleanEmail,
      options: {
        emailRedirectTo,
      },
    });

    if (error) {
      return {
        success: false,
        error:
          "We couldn't resend the verification email. Please try again later.",
      };
    }

    return {
      success: true,
    };
  } catch {
    return {
      success: false,
      error:
        "Something went wrong. Please try again later.",
    };
  }
}
