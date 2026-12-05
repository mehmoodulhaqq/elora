
/* ==========================================
   ELORA — INTEGRATION TESTS
   File #66
   ========================================== */

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";


// ==========================================
// 1. MOCK SUPABASE SERVER CLIENT
// ==========================================

const {
  createClientMock,
  resendMock,
} = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  resendMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

import {
  resendSignupVerification,
} from "@/app/actions/auth";


// ==========================================
// 2. TEST SETUP
// ==========================================

beforeEach(() => {
  vi.clearAllMocks();

  vi.stubEnv(
    "NEXT_PUBLIC_APP_URL",
    "https://elora.example",
  );

  createClientMock.mockResolvedValue({
    auth: {
      resend: resendMock,
    },
  });

  resendMock.mockResolvedValue({
    error: null,
  });
});


// ==========================================
// 3. SIGNUP VERIFICATION
// ==========================================

describe("Signup verification integration", () => {
  it("rejects an invalid email before contacting Supabase", async () => {
    const result = await resendSignupVerification(
      "not-an-email",
    );

    expect(result).toEqual({
      success: false,
      error: "Please enter a valid email address.",
    });

    expect(createClientMock).not.toHaveBeenCalled();
    expect(resendMock).not.toHaveBeenCalled();
  });


  it("normalizes the email address", async () => {
    const result = await resendSignupVerification(
      "  USER@EXAMPLE.COM  ",
    );

    expect(result).toEqual({
      success: true,
    });

    expect(resendMock).toHaveBeenCalledWith({
      type: "signup",
      email: "user@example.com",
      options: {
        emailRedirectTo:
          "https://elora.example/auth/callback?next=%2Fonboarding",
      },
    });
  });


  it("creates the Supabase client only for valid input", async () => {
    await resendSignupVerification(
      "person@example.com",
    );

    expect(createClientMock).toHaveBeenCalledTimes(1);
  });


  it("returns a safe error when Supabase rejects the request", async () => {
    resendMock.mockResolvedValue({
      error: {
        message: "Internal provider error",
      },
    });

    const result = await resendSignupVerification(
      "person@example.com",
    );

    expect(result).toEqual({
      success: false,
      error:
        "We couldn't resend the verification email. Please try again later.",
    });
  });


  it("handles unexpected Supabase exceptions", async () => {
    createClientMock.mockRejectedValue(
      new Error("Internal database details"),
    );

    const result = await resendSignupVerification(
      "person@example.com",
    );

    expect(result).toEqual({
      success: false,
      error:
        "Something went wrong. Please try again later.",
    });
  });


  it("does not expose provider error details to the user", async () => {
    resendMock.mockResolvedValue({
      error: {
        message:
          "Sensitive provider response and internal details",
      },
    });

    const result = await resendSignupVerification(
      "person@example.com",
    );

    expect(result.error).not.toContain(
      "Sensitive provider response",
    );
  });


  it("uses the local fallback URL when no application URL is configured", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_APP_URL",
      "",
    );

    await resendSignupVerification(
      "person@example.com",
    );

    expect(resendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        options: {
          emailRedirectTo:
            "http://localhost:3000/auth/callback?next=%2Fonboarding",
        },
      }),
    );
  });
});
