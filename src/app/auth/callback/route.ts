
import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/security";

function redirectToLogin(
  request: NextRequest,
  errorCode = "authentication_failed",
) {
  const url = new URL("/login", request.url);

  url.searchParams.set("error", errorCode);

  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");

  const requestedPath = getSafeRedirectPath(
    requestUrl.searchParams.get("next"),
    "/onboarding",
  );

  if (!code) {
    return redirectToLogin(request);
  }

  try {
    const supabase = await createClient();

    // Exchange the OAuth authorization code for a session.
    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      return redirectToLogin(request);
    }

    // Verify the authenticated user.
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return redirectToLogin(request);
    }

    // Check whether the user has completed onboarding.
    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();

    if (profileError) {
      return redirectToLogin(
        request,
        "profile_check_failed",
      );
    }

    // New users or users with incomplete profiles
    // must complete onboarding before entering Chats.
    const destination = profile?.username
      ? requestedPath
      : "/onboarding";

    return NextResponse.redirect(
      new URL(destination, requestUrl.origin),
    );
  } catch {
    return redirectToLogin(request);
  }
}
