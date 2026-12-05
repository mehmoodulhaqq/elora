
"use server";

import { createClient } from "@/lib/supabase/server";

import {
  isValidUsername,
  normalizePlainText,
  normalizeUsername,
} from "@/lib/security";

import type { ActionResult } from "@/types";

interface CompleteOnboardingInput {
  displayName: string;
  username: string;
}

interface CompletedProfile {
  displayName: string;
  username: string;
}

export async function completeOnboarding(
  input: CompleteOnboardingInput,
): Promise<ActionResult<CompletedProfile>> {
  if (
    !input ||
    typeof input.displayName !== "string" ||
    typeof input.username !== "string"
  ) {
    return {
      success: false,
      error: "Please provide valid profile information.",
    };
  }

  const displayName = normalizePlainText(
    input.displayName,
    40,
  );

  const username = normalizeUsername(input.username);

  if (displayName.length < 2) {
    return {
      success: false,
      error: "Your display name must contain at least 2 characters.",
    };
  }

  if (!isValidUsername(username)) {
    return {
      success: false,
      error:
        "Your username must be 3–24 characters and contain only lowercase letters, numbers or underscores.",
    };
  }

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: "Please log in before setting up your profile.",
      };
    }

    // Check whether another account already uses this username.

    const {
      data: existingProfile,
      error: lookupError,
    } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .neq("id", user.id)
      .maybeSingle();

    if (lookupError) {
      return {
        success: false,
        error: "We couldn't verify that username. Please try again.",
      };
    }

    if (existingProfile) {
      return {
        success: false,
        error: "That username is already taken. Please choose another.",
      };
    }

    // Update the profile created by the database signup trigger.

    const {
      data: updatedProfile,
      error: saveError,
    } = await supabase
      .from("profiles")
      .update({
        display_name: displayName,
        username,
      })
      .eq("id", user.id)
      .select("id")
      .maybeSingle();

    if (saveError) {
      if (saveError.code === "23505") {
        return {
          success: false,
          error: "That username is already taken. Please choose another.",
        };
      }

      return {
        success: false,
        error: "We couldn't save your profile. Please try again.",
      };
    }

    if (!updatedProfile) {
      return {
        success: false,
        error: "Your profile could not be found. Please try again.",
      };
    }

    return {
      success: true,
      data: {
        displayName,
        username,
      },
    };
  } catch {
    return {
      success: false,
      error: "Something went wrong. Please try again later.",
    };
  }
}
