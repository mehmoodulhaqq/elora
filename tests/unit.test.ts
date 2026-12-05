
/* ==========================================
   ELORA — UNIT TESTS
   File #65
   ========================================== */

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  assertValidUuid,
  createUserStoragePath,
  getFileExtensionFromMimeType,
  getSafeRedirectPath,
  isAllowedMimeType,
  isSafeRedirectPath,
  isSafeStoragePath,
  isValidUsername,
  isValidUuid,
  normalizeFileName,
  normalizePlainText,
  normalizeUsername,
  validateUploadFile,
} from "@/lib/security";

import {
  getMetricRating,
  formatPerformanceValue,
  debounce,
  throttle,
} from "@/lib/performance";

import {
  getThemeDefinition,
  getThemeOrFallback,
  isKnownThemeId,
  THEMES,
} from "@/lib/appearance";

import {
  getSafeErrorMessage,
  getValidationErrorMessage,
  getValidationIssues,
  isDuplicateError,
  isNotFoundError,
  isPermissionError,
  isRateLimitError,
} from "@/lib/validation-errors";


// ==========================================
// 1. SECURITY — UUID VALIDATION
// ==========================================

describe("UUID validation", () => {
  const validUuid =
    "550e8400-e29b-41d4-a716-446655440000";

  it("accepts a valid UUID", () => {
    expect(isValidUuid(validUuid)).toBe(true);
  });

  it("rejects an invalid UUID", () => {
    expect(isValidUuid("not-a-uuid")).toBe(false);
  });

  it("rejects an empty value", () => {
    expect(isValidUuid("")).toBe(false);
  });

  it("throws when an invalid UUID is asserted", () => {
    expect(() => assertValidUuid("invalid")).toThrow(
      "ID is invalid.",
    );
  });

  it("uses a custom field name in assertion errors", () => {
    expect(() =>
      assertValidUuid("invalid", "Conversation ID"),
    ).toThrow("Conversation ID is invalid.");
  });
});


// ==========================================
// 2. SECURITY — USERNAME VALIDATION
// ==========================================

describe("Username validation", () => {
  it("normalizes usernames", () => {
    expect(normalizeUsername("  @@Mehmood_01  ")).toBe(
      "mehmood_01",
    );
  });

  it("accepts valid usernames", () => {
    expect(isValidUsername("elora_user")).toBe(true);
  });

  it("rejects usernames that are too short", () => {
    expect(isValidUsername("ab")).toBe(false);
  });

  it("rejects usernames containing spaces", () => {
    expect(isValidUsername("elora user")).toBe(false);
  });

  it("rejects usernames containing unsupported characters", () => {
    expect(isValidUsername("elora.user")).toBe(false);
  });
});


// ==========================================
// 3. SECURITY — TEXT NORMALIZATION
// ==========================================

describe("Plain text normalization", () => {
  it("trims surrounding whitespace", () => {
    expect(normalizePlainText("  Hello Elora  ")).toBe(
      "Hello Elora",
    );
  });

  it("removes prohibited control characters", () => {
    expect(normalizePlainText("Hello\u0000World")).toBe(
      "HelloWorld",
    );
  });

  it("respects the maximum length", () => {
    expect(normalizePlainText("Hello World", 5)).toBe(
      "Hello",
    );
  });

  it("handles a zero-length limit", () => {
    expect(normalizePlainText("Hello", 0)).toBe("");
  });
});


// ==========================================
// 4. SECURITY — FILE VALIDATION
// ==========================================

describe("File validation", () => {
  const policy = {
    allowedMimeTypes: [
      "image/jpeg",
      "image/png",
      "application/pdf",
    ],
    maxBytes: 5 * 1024 * 1024,
  };

  it("accepts a valid image", () => {
    const result = validateUploadFile(
      {
        name: "avatar.png",
        size: 1024,
        type: "image/png",
      },
      policy,
    );

    expect(result).toEqual({
      valid: true,
      error: null,
      extension: "png",
    });
  });

  it("rejects an empty file", () => {
    const result = validateUploadFile(
      {
        name: "empty.png",
        size: 0,
        type: "image/png",
      },
      policy,
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe(
      "The selected file is empty or invalid.",
    );
  });

  it("rejects an oversized file", () => {
    const result = validateUploadFile(
      {
        name: "large.png",
        size: 10 * 1024 * 1024,
        type: "image/png",
      },
      policy,
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe(
      "The selected file exceeds the upload size limit.",
    );
  });

  it("rejects unsupported file types", () => {
    const result = validateUploadFile(
      {
        name: "script.js",
        size: 1024,
        type: "application/javascript",
      },
      policy,
    );

    expect(result.valid).toBe(false);
  });

  it("rejects an invalid upload policy", () => {
    const result = validateUploadFile(
      {
        name: "avatar.png",
        size: 1024,
        type: "image/png",
      },
      {
        allowedMimeTypes: ["image/png"],
        maxBytes: 0,
      },
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe(
      "The upload size limit is not configured.",
    );
  });

  it("checks MIME types without case sensitivity", () => {
    expect(
      isAllowedMimeType(" IMAGE/PNG ", ["image/png"]),
    ).toBe(true);
  });

  it("maps MIME types to file extensions", () => {
    expect(
      getFileExtensionFromMimeType("image/jpeg"),
    ).toBe("jpg");

    expect(
      getFileExtensionFromMimeType("unknown/type"),
    ).toBeNull();
  });

  it("creates a safe user storage path", () => {
    const path = createUserStoragePath(
      "550e8400-e29b-41d4-a716-446655440000",
      {
        name: "avatar.png",
        size: 1024,
        type: "image/png",
      },
    );

    expect(
      isSafeStoragePath(path),
    ).toBe(true);

    expect(path).toMatch(
      /^550e8400-e29b-41d4-a716-446655440000\/.+\.png$/,
    );
  });
});


// ==========================================
// 5. SECURITY — FILE NAME NORMALIZATION
// ==========================================

describe("Filename normalization", () => {
  it("removes directory traversal from filenames", () => {
    expect(
      normalizeFileName("../../avatar.png"),
    ).toBe("avatar.png");
  });

  it("replaces unsupported characters", () => {
    expect(
      normalizeFileName("my avatar!.png"),
    ).toBe("my_avatar_.png");
  });

  it("limits filename length", () => {
    expect(
      normalizeFileName(`${"a".repeat(150)}.png`),
    ).toHaveLength(120);
  });
});


// ==========================================
// 6. SECURITY — STORAGE PATHS
// ==========================================

describe("Storage path validation", () => {
  it("accepts a safe storage path", () => {
    expect(
      isSafeStoragePath(
        "user-id/avatar_01.png",
      ),
    ).toBe(true);
  });

  it("rejects parent directory traversal", () => {
    expect(
      isSafeStoragePath("../private/file.png"),
    ).toBe(false);
  });

  it("rejects absolute paths", () => {
    expect(
      isSafeStoragePath("/private/file.png"),
    ).toBe(false);
  });

  it("rejects Windows-style paths", () => {
    expect(
      isSafeStoragePath("user\\avatar.png"),
    ).toBe(false);
  });
});


// ==========================================
// 7. SECURITY — REDIRECT VALIDATION
// ==========================================

describe("Redirect validation", () => {
  it("accepts internal paths", () => {
    expect(
      isSafeRedirectPath("/chats"),
    ).toBe(true);
  });

  it("accepts internal paths with query parameters", () => {
    expect(
      isSafeRedirectPath("/chats?filter=unread"),
    ).toBe(true);
  });

  it("rejects external URLs", () => {
    expect(
      isSafeRedirectPath("https://example.com"),
    ).toBe(false);
  });

  it("rejects protocol-relative URLs", () => {
    expect(
      isSafeRedirectPath("//example.com"),
    ).toBe(false);
  });

  it("rejects backslash paths", () => {
    expect(
      isSafeRedirectPath("/\\example.com"),
    ).toBe(false);
  });

  it("uses the fallback for unsafe redirects", () => {
    expect(
      getSafeRedirectPath("//example.com"),
    ).toBe("/chats");
  });

  it("preserves valid internal redirects", () => {
    expect(
      getSafeRedirectPath("/profile/settings"),
    ).toBe("/profile/settings");
  });
});


// ==========================================
// 8. APPEARANCE — THEMES
// ==========================================

describe("Appearance themes", () => {
  it("contains the six currently configured themes", () => {
    expect(THEMES).toHaveLength(6);
  });

  it("recognizes the default theme", () => {
    expect(isKnownThemeId("default")).toBe(true);
  });

  it("rejects unknown theme names", () => {
    expect(isKnownThemeId("unknown-theme")).toBe(false);
  });

  it("returns the theme definition", () => {
    expect(
      getThemeDefinition("midnight")?.mode,
    ).toBe("dark");
  });

  it("uses the fallback for an unknown theme", () => {
    expect(
      getThemeOrFallback("unknown-theme"),
    ).toBe("default");
  });

  it("uses the fallback for a missing theme", () => {
    expect(
      getThemeOrFallback(null),
    ).toBe("default");
  });
});


// ==========================================
// 9. VALIDATION — SAFE ERROR MESSAGES
// ==========================================

describe("Safe error messages", () => {
  it("maps duplicate database errors", () => {
    expect(
      getSafeErrorMessage({
        code: "23505",
      }),
    ).toBe("This information is already in use.");
  });

  it("maps permission errors", () => {
    expect(
      isPermissionError({
        code: "42501",
      }),
    ).toBe(true);
  });

  it("maps duplicate errors", () => {
    expect(
      isDuplicateError({
        code: "23505",
      }),
    ).toBe(true);
  });

  it("maps not found errors", () => {
    expect(
      isNotFoundError({
        code: "PGRST116",
      }),
    ).toBe(true);
  });

  it("maps rate limit errors", () => {
    expect(
      isRateLimitError({
        code: "rate_limit_exceeded",
      }),
    ).toBe(true);
  });

  it("does not expose internal error messages", () => {
    expect(
      getSafeErrorMessage(
        new Error("Internal database connection details"),
      ),
    ).toBe("Something went wrong. Please try again.");
  });

  it("extracts validation issues", () => {
    const issues = getValidationIssues({
      issues: [
        {
          path: ["email"],
          message: "Enter a valid email address.",
        },
      ],
    });

    expect(issues).toEqual([
      {
        path: ["email"],
        message: "Enter a valid email address.",
      },
    ]);
  });

  it("returns the first validation message", () => {
    expect(
      getValidationErrorMessage({
        issues: [
          {
            path: ["email"],
            message: "Email is required.",
          },
          {
            path: ["password"],
            message: "Password is required.",
          },
        ],
      }),
    ).toBe("Email is required.");
  });
});


// ==========================================
// 10. PERFORMANCE — METRIC RATINGS
// ==========================================

describe("Performance metric ratings", () => {
  it("rates a fast LCP as good", () => {
    expect(
      getMetricRating("LCP", 1800),
    ).toBe("good");
  });

  it("rates a slow LCP as poor", () => {
    expect(
      getMetricRating("LCP", 4500),
    ).toBe("poor");
  });

  it("rates a good CLS as good", () => {
    expect(
      getMetricRating("CLS", 0.05),
    ).toBe("good");
  });

  it("rates a high CLS as poor", () => {
    expect(
      getMetricRating("CLS", 0.3),
    ).toBe("poor");
  });

  it("rates a responsive interaction as good", () => {
    expect(
      getMetricRating("INP", 150),
    ).toBe("good");
  });

  it("rates a slow interaction as poor", () => {
    expect(
      getMetricRating("INP", 600),
    ).toBe("poor");
  });

  it("rejects invalid metric values", () => {
    expect(
      getMetricRating("LCP", Number.NaN),
    ).toBe("poor");
  });

  it("formats millisecond values", () => {
    expect(
      formatPerformanceValue(123.6),
    ).toBe("124 ms");
  });

  it("formats CLS values", () => {
    expect(
      formatPerformanceValue(0.125, "score"),
    ).toBe("0.125");
  });

  it("handles unavailable values", () => {
    expect(
      formatPerformanceValue(Number.NaN),
    ).toBe("Unavailable");
  });
});


// ==========================================
// 11. PERFORMANCE — DEBOUNCE
// ==========================================

describe("Debounce", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs after the delay", () => {
    vi.useFakeTimers();

    const callback = vi.fn();
    const debounced = debounce(callback, 200);

    debounced();

    expect(callback).not.toHaveBeenCalled();

    vi.advanceTimersByTime(200);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("runs only once for rapid calls", () => {
    vi.useFakeTimers();

    const callback = vi.fn();
    const debounced = debounce(callback, 200);

    debounced();
    debounced();
    debounced();

    vi.advanceTimersByTime(200);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("uses the latest arguments", () => {
    vi.useFakeTimers();

    const callback = vi.fn();
    const debounced = debounce(
      callback,
      200,
    );

    debounced("first");
    debounced("latest");

    vi.advanceTimersByTime(200);

    expect(callback).toHaveBeenCalledWith(
      "latest",
    );
  });
});


// ==========================================
// 12. PERFORMANCE — THROTTLE
// ==========================================

describe("Throttle", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("executes the first call immediately", () => {
    vi.useFakeTimers();

    const callback = vi.fn();
    const throttled = throttle(callback, 200);

    throttled();

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("limits rapid repeated calls", () => {
    vi.useFakeTimers();

    const callback = vi.fn();
    const throttled = throttle(callback, 200);

    throttled();
    throttled();
    throttled();

    expect(callback).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(200);

    expect(callback).toHaveBeenCalledTimes(2);
  });
});
