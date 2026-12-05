
import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function getSafeNextPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return "/onboarding";
  }

  return value;
}

function redirectToLogin(request: NextRequest) {
  const url = new URL("/login", request.url);

  url.searchParams.set(
    "error",
    "authentication_failed",
  );

  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(
    requestUrl.searchParams.get("next"),
  );

  if (!code) {
    return redirectToLogin(request);
  }

  try {
    const supabase = await createClient();

    const { error } =
      await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return redirectToLogin(request);
    }

    const destination = new URL(
      nextPath,
      requestUrl.origin,
    );

    return NextResponse.redirect(destination);
  } catch {
    return redirectToLogin(request);
  }
}
