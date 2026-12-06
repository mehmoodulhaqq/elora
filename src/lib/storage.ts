/* ==========================================
   ELORA — SUPABASE STORAGE
   File #25
   ========================================== */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types";

import {
  assertValidUuid,
  createUserStoragePath,
  isSafeStoragePath,
  validateUploadFile,
  type UploadValidationPolicy,
} from "@/lib/security";

// ==========================================
// 1. STORAGE CLIENT TYPE
// ==========================================

type StorageClient = SupabaseClient<Database>;

// ==========================================
// 2. STORAGE BUCKETS
// ==========================================

export const STORAGE_BUCKETS = {
  avatars: "avatars",
  banners: "banners",
  chatAttachments: "chat-attachments",
  storyMedia: "story-media",
  chatWallpapers: "chat-wallpapers",
} as const;

export type StorageBucket =
  (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

// ==========================================
// 3. STORAGE RESULT TYPES
// ==========================================

export interface UploadedStorageFile {
  bucket: StorageBucket;
  path: string;
}

export interface SignedStorageFile {
  bucket: StorageBucket;
  path: string;
  signedUrl: string;
}

// ==========================================
// 4. UPLOAD OPTIONS
// ==========================================

export interface UploadUserFileOptions {
  userId: string;
  bucket: StorageBucket;
  file: File;

  policy: UploadValidationPolicy;

  cacheControlSeconds?: number;
}

// ==========================================
// 5. UPLOAD USER FILE
// ==========================================

export async function uploadUserFile(
  client: StorageClient,
  options: UploadUserFileOptions,
): Promise<UploadedStorageFile> {
  const { userId, bucket, file, policy, cacheControlSeconds = 3600 } = options;

  assertValidUuid(userId, "User ID");

  const validation = validateUploadFile(file, policy);

  if (!validation.valid) {
    throw new Error(validation.error ?? "The selected file is invalid.");
  }

  const path = createUserStoragePath(userId, file);

  const cacheControl = String(
    Math.max(0, Math.min(Math.floor(cacheControlSeconds), 31536000)),
  );

  const { data, error } = await client.storage.from(bucket).upload(path, file, {
    cacheControl,
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(`File upload failed: ${error.message}`);
  }

  return {
    bucket,
    path: data.path,
  };
}

// ==========================================
// 6. CREATE SIGNED URL
// ==========================================

export async function createSignedStorageUrl(
  client: StorageClient,
  bucket: StorageBucket,
  path: string,
  expiresInSeconds = 3600,
): Promise<SignedStorageFile> {
  if (!isSafeStoragePath(path)) {
    throw new Error("The storage path is invalid.");
  }

  const expiresIn = Math.max(
    60,
    Math.min(Math.floor(expiresInSeconds), 604800),
  );

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);

  if (error) {
    throw new Error(`Could not create a file URL: ${error.message}`);
  }

  return {
    bucket,
    path,
    signedUrl: data.signedUrl,
  };
}

// ==========================================
// 7. CREATE SIGNED URLS FOR MULTIPLE FILES
// ==========================================

export async function createSignedStorageUrls(
  client: StorageClient,
  bucket: StorageBucket,
  paths: readonly string[],
  expiresInSeconds = 3600,
): Promise<SignedStorageFile[]> {
  const uniquePaths = [...new Set(paths)];

  if (uniquePaths.length === 0) {
    return [];
  }

  if (uniquePaths.some((path) => !isSafeStoragePath(path))) {
    throw new Error("One or more storage paths are invalid.");
  }

  const expiresIn = Math.max(
    60,
    Math.min(Math.floor(expiresInSeconds), 604800),
  );

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrls(uniquePaths, expiresIn);

  if (error) {
    throw new Error(`Could not create file URLs: ${error.message}`);
  }

  return (data ?? []).flatMap((file) =>
    file.path && file.signedUrl
      ? [{ bucket, path: file.path, signedUrl: file.signedUrl }]
      : [],
  );
}

// ==========================================
// 8. DELETE STORED FILES
// ==========================================

export async function removeStoredFiles(
  client: StorageClient,
  bucket: StorageBucket,
  paths: readonly string[],
): Promise<void> {
  if (paths.length === 0) {
    return;
  }

  const uniquePaths = [...new Set(paths)];

  if (uniquePaths.some((path) => !isSafeStoragePath(path))) {
    throw new Error("One or more storage paths are invalid.");
  }

  const { error } = await client.storage.from(bucket).remove(uniquePaths);

  if (error) {
    throw new Error(`Could not delete stored files: ${error.message}`);
  }
}

// ==========================================
// 9. DELETE A SINGLE STORED FILE
// ==========================================

export async function removeStoredFile(
  client: StorageClient,
  bucket: StorageBucket,
  path: string,
): Promise<void> {
  await removeStoredFiles(client, bucket, [path]);
}

// ==========================================
// 10. STORAGE UTILITIES
// ==========================================

export const storageUtils = {
  isSafeStoragePath,
  validateUploadFile,
};
