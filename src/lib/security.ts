
/* ==========================================
   ELORA — SECURITY UTILITIES
   File #24
   ========================================== */


// ==========================================
// 1. SECURITY CONSTANTS
// ==========================================

export const SECURITY_LIMITS = {
  usernameMinLength: 3,
  usernameMaxLength: 24,

  defaultTextMaxLength: 5000,

  storagePathMaxLength: 512,

  maxRedirectPathLength: 2048,
} as const;


// ==========================================
// 2. UUID VALIDATION
// ==========================================

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(
  value: string,
): boolean {
  return UUID_REGEX.test(value);
}

export function assertValidUuid(
  value: string,
  fieldName = "ID",
): void {
  if (!isValidUuid(value)) {
    throw new Error(`${fieldName} is invalid.`);
  }
}


// ==========================================
// 3. USERNAME VALIDATION
// ==========================================

const USERNAME_REGEX = /^[a-z0-9_]+$/;

export function normalizeUsername(
  value: string,
): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
}

export function isValidUsername(
  value: string,
): boolean {
  const username = normalizeUsername(value);

  return (
    username.length >= SECURITY_LIMITS.usernameMinLength &&
    username.length <= SECURITY_LIMITS.usernameMaxLength &&
    USERNAME_REGEX.test(username)
  );
}


// ==========================================
// 4. PLAIN TEXT NORMALIZATION
// ==========================================

export function normalizePlainText(
  value: string,
  maxLength = SECURITY_LIMITS.defaultTextMaxLength,
): string {
  const safeMaxLength = Math.max(
    0,
    Math.floor(maxLength),
  );

  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, safeMaxLength);
}


// ==========================================
// 5. FILENAME NORMALIZATION
// ==========================================

export function normalizeFileName(
  fileName: string,
): string {
  const lastPathSegment = fileName
    .replace(/\\/g, "/")
    .split("/")
    .pop() ?? "";

  return lastPathSegment
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+/, "")
    .slice(0, 120);
}


// ==========================================
// 6. MIME TYPE / EXTENSION MAP
// ==========================================

const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",

  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",

  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/wav": "wav",

  "application/pdf": "pdf",

  "application/msword": "doc",

  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",

  "application/vnd.ms-excel": "xls",

  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "xlsx",

  "text/plain": "txt",
};


// ==========================================
// 7. MIME TYPE VALIDATION
// ==========================================

export function isAllowedMimeType(
  mimeType: string,
  allowedMimeTypes: readonly string[],
): boolean {
  return allowedMimeTypes.includes(
    mimeType.trim().toLowerCase(),
  );
}

export function getFileExtensionFromMimeType(
  mimeType: string,
): string | null {
  return MIME_EXTENSIONS[
    mimeType.trim().toLowerCase()
  ] ?? null;
}


// ==========================================
// 8. UPLOAD VALIDATION
// ==========================================

export interface UploadFileLike {
  name: string;
  size: number;
  type: string;
}

export interface UploadValidationPolicy {
  allowedMimeTypes: readonly string[];
  maxBytes: number;
}

export interface UploadValidationResult {
  valid: boolean;
  error: string | null;
  extension: string | null;
}

export function validateUploadFile(
  file: UploadFileLike,
  policy: UploadValidationPolicy,
): UploadValidationResult {
  if (!file.name.trim()) {
    return {
      valid: false,
      error: "A file name is required.",
      extension: null,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty or invalid.",
      extension: null,
    };
  }

  if (
    !Number.isFinite(policy.maxBytes) ||
    policy.maxBytes <= 0
  ) {
    return {
      valid: false,
      error: "The upload size limit is not configured.",
      extension: null,
    };
  }

  if (file.size > policy.maxBytes) {
    return {
      valid: false,
      error: "The selected file exceeds the upload size limit.",
      extension: null,
    };
  }

  if (
    !isAllowedMimeType(
      file.type,
      policy.allowedMimeTypes,
    )
  ) {
    return {
      valid: false,
      error: "This file type is not supported.",
      extension: null,
    };
  }

  const extension = getFileExtensionFromMimeType(
    file.type,
  );

  if (!extension) {
    return {
      valid: false,
      error: "The file extension could not be determined.",
      extension: null,
    };
  }

  return {
    valid: true,
    error: null,
    extension,
  };
}


// ==========================================
// 9. STORAGE PATH VALIDATION
// ==========================================

export function isSafeStoragePath(
  path: string,
): boolean {
  if (
    !path ||
    path.length > SECURITY_LIMITS.storagePathMaxLength ||
    path.startsWith("/") ||
    path.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(path)
  ) {
    return false;
  }

  const segments = path.split("/");

  if (segments.some(
    (segment) =>
      !segment ||
      segment === "." ||
      segment === ".." ||
      !/^[a-zA-Z0-9._-]+$/.test(segment),
  )) {
    return false;
  }

  return true;
}


// ==========================================
// 10. USER STORAGE PATH GENERATION
// ==========================================

export function createUserStoragePath(
  userId: string,
  file: UploadFileLike,
): string {
  assertValidUuid(userId, "User ID");

  const extension = getFileExtensionFromMimeType(
    file.type,
  );

  if (!extension) {
    throw new Error("Unsupported file type.");
  }

  const path = `${userId}/${crypto.randomUUID()}.${extension}`;

  if (!isSafeStoragePath(path)) {
    throw new Error("Could not generate a safe storage path.");
  }

  return path;
}


// ==========================================
// 11. SAFE REDIRECT VALIDATION
// ==========================================

export function isSafeRedirectPath(
  value: string,
): boolean {
  if (
    !value ||
    value.length > SECURITY_LIMITS.maxRedirectPathLength ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(value)
  ) {
    return false;
  }

  return true;
}

export function getSafeRedirectPath(
  value: string | null | undefined,
  fallback = "/chats",
): string {
  if (!value || !isSafeRedirectPath(value)) {
    return fallback;
  }

  return value;
}
