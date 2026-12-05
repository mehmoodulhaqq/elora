
/* ==========================================
   ELORA — VALIDATION AND ERROR UTILITIES
   File #42
   ========================================== */


// ==========================================
// 1. TYPES
// ==========================================

export interface ValidationIssue {
  path: PropertyKey[];
  message: string;
}

export interface SafeErrorOptions {
  fallback?: string;
  includeValidationDetails?: boolean;
}


// ==========================================
// 2. COMMON SAFE MESSAGES
// ==========================================

const SAFE_ERROR_MESSAGES: Record<string, string> = {
  "23505": "This information is already in use.",
  "23503": "This operation references information that is no longer available.",
  "23502": "Some required information is missing.",
  "23514": "The submitted information does not meet the requirements.",
  "42501": "You do not have permission to perform this action.",
  "PGRST116": "The requested information could not be found.",
  "PGRST301": "Your session has expired. Please sign in again.",
  "invalid_credentials": "The email or password is incorrect.",
  "email_not_confirmed": "Please verify your email address before continuing.",
  "user_already_exists": "An account with this email address already exists.",
  "weak_password": "Choose a stronger password.",
  "over_email_send_rate_limit": "Too many email requests. Please wait before trying again.",
  "over_request_rate_limit": "Too many requests. Please wait and try again.",
  "rate_limit_exceeded": "Too many requests. Please wait and try again.",
  "storage/object-not-found": "The requested file could not be found.",
  "storage/unauthorized": "You do not have permission to access this file.",
  "storage/invalid-credentials": "File storage could not verify your access.",
};


// ==========================================
// 3. SAFE FALLBACK
// ==========================================

const DEFAULT_FALLBACK =
  "Something went wrong. Please try again.";


function normalizeErrorCode(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();

  return normalized || null;
}


// ==========================================
// 4. EXTRACT ERROR CODE
// ==========================================

function getErrorCode(error: unknown): string | null {
  if (
    !error ||
    typeof error !== "object" ||
    !("code" in error)
  ) {
    return null;
  }

  return normalizeErrorCode(error.code);
}


// ==========================================
// 5. VALIDATION ERROR EXTRACTION
// ==========================================

export function getValidationIssues(
  error: unknown,
): ValidationIssue[] {
  if (!error || typeof error !== "object") {
    return [];
  }

  if (!("issues" in error) || !Array.isArray(error.issues)) {
    return [];
  }

  return error.issues.flatMap((issue: unknown) => {
    if (!issue || typeof issue !== "object") {
      return [];
    }

    const candidate = issue as {
      path?: unknown;
      message?: unknown;
    };

    if (typeof candidate.message !== "string") {
      return [];
    }

    const path = Array.isArray(candidate.path)
      ? candidate.path.filter(
          (part): part is PropertyKey =>
            typeof part === "string" ||
            typeof part === "number" ||
            typeof part === "symbol",
        )
      : [];

    return [
      {
        path,
        message: candidate.message,
      },
    ];
  });
}


// ==========================================
// 6. VALIDATION MESSAGE
// ==========================================

export function getValidationErrorMessage(
  error: unknown,
  fallback = "Please check the information you entered.",
): string {
  const issues = getValidationIssues(error);

  if (issues.length === 0) {
    return fallback;
  }

  return issues[0].message;
}


// ==========================================
// 7. SAFE ERROR MESSAGE
// ==========================================

export function getSafeErrorMessage(
  error: unknown,
  fallback = DEFAULT_FALLBACK,
): string {
  const safeFallback =
    typeof fallback === "string" && fallback.trim()
      ? fallback.trim()
      : DEFAULT_FALLBACK;

  const code = getErrorCode(error);

  if (code && SAFE_ERROR_MESSAGES[code]) {
    return SAFE_ERROR_MESSAGES[code];
  }

  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    error.name === "ZodError"
  ) {
    return getValidationErrorMessage(error, safeFallback);
  }

  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    error.name === "AbortError"
  ) {
    return "The request was cancelled. Please try again.";
  }

  if (error instanceof TypeError) {
    return "A network or connection problem occurred. Please check your connection.";
  }

  /*
    Do not return arbitrary Error.message values.

    They may contain database details, internal paths,
    provider responses or other implementation information.
  */

  return safeFallback;
}


// ==========================================
// 8. ERROR CLASSIFICATION
// ==========================================

export function isDuplicateError(
  error: unknown,
): boolean {
  return getErrorCode(error) === "23505";
}


export function isPermissionError(
  error: unknown,
): boolean {
  const code = getErrorCode(error);

  return (
    code === "42501" ||
    code === "storage/unauthorized"
  );
}


export function isNotFoundError(
  error: unknown,
): boolean {
  const code = getErrorCode(error);

  return (
    code === "PGRST116" ||
    code === "storage/object-not-found"
  );
}


export function isRateLimitError(
  error: unknown,
): boolean {
  const code = getErrorCode(error);

  return (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    code === "rate_limit_exceeded"
  );
}


// ==========================================
// 9. ERROR UTILITIES
// ==========================================

export const validationErrorUtils = {
  getSafeErrorMessage,
  getValidationErrorMessage,
  getValidationIssues,
  isDuplicateError,
  isPermissionError,
  isNotFoundError,
  isRateLimitError,
};
