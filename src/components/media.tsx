
"use client";

/* ==========================================
   ELORA — MEDIA COMPONENTS
   File #16
   ========================================== */

import { useState } from "react";
import {
  Download,
  File,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  ImageOff,
  Play,
} from "lucide-react";


// ==========================================
// 1. MEDIA TYPES
// ==========================================

export type MediaKind =
  | "image"
  | "video"
  | "audio"
  | "file";

export interface MediaAttachment {
  id: string;
  kind: MediaKind;
  url: string;
  name: string;
  mimeType?: string;
  size?: number;
  thumbnailUrl?: string;
  duration?: number;
}

interface MediaAttachmentProps {
  attachment: MediaAttachment;
  compact?: boolean;
  onOpen?: (attachment: MediaAttachment) => void;
}


// ==========================================
// 2. HELPERS
// ==========================================

function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes < 0) {
    return "Unknown size";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}


function formatDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds)) {
    return "";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}


function getFileIcon(mimeType?: string) {
  if (!mimeType) return File;

  if (mimeType.startsWith("image/")) return FileImage;
  if (mimeType.startsWith("video/")) return FileVideo;
  if (mimeType.startsWith("audio/")) return FileAudio;

  if (
    mimeType.includes("pdf") ||
    mimeType.includes("document") ||
    mimeType.includes("text")
  ) {
    return FileText;
  }

  if (
    mimeType.includes("zip") ||
    mimeType.includes("compressed")
  ) {
    return FileArchive;
  }

  return File;
}


// ==========================================
// 3. IMAGE ATTACHMENT
// ==========================================

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}

export function MediaImage({
  src,
  alt,
  className = "",
  onClick,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex aspect-video items-center justify-center rounded-xl bg-surface-muted text-muted-foreground ${className}`}
        role="img"
        aria-label="Image unavailable"
      >
        <div className="flex flex-col items-center gap-2">
          <ImageOff size={24} />
          <span className="text-xs">Image unavailable</span>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={`View image: ${alt}`}
      className={`group block overflow-hidden rounded-xl bg-surface-muted text-left disabled:cursor-default ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </button>
  );
}


// ==========================================
// 4. VIDEO ATTACHMENT
// ==========================================

interface MediaVideoProps {
  src: string;
  poster?: string;
  className?: string;
}

export function MediaVideo({
  src,
  poster,
  className = "",
}: MediaVideoProps) {
  return (
    <video
      src={src}
      poster={poster}
      controls
      playsInline
      preload="metadata"
      className={`w-full overflow-hidden rounded-xl bg-black ${className}`}
    >
      Your browser does not support video playback.
    </video>
  );
}


// ==========================================
// 5. AUDIO ATTACHMENT
// ==========================================

interface MediaAudioProps {
  src: string;
  title?: string;
  className?: string;
}

export function MediaAudio({
  src,
  title = "Audio attachment",
  className = "",
}: MediaAudioProps) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border border-border bg-surface p-3 ${className}`}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Play size={18} fill="currentColor" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="mb-2 truncate text-sm font-medium text-foreground">
          {title}
        </p>

        <audio
          src={src}
          controls
          preload="metadata"
          className="h-9 w-full"
        >
          Your browser does not support audio playback.
        </audio>
      </div>
    </div>
  );
}


// ==========================================
// 6. FILE ATTACHMENT
// ==========================================

interface MediaFileProps {
  attachment: MediaAttachment;
  compact?: boolean;
}

export function MediaFile({
  attachment,
  compact = false,
}: MediaFileProps) {
  const Icon = getFileIcon(attachment.mimeType);

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-surface p-3">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
        <Icon size={21} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {attachment.name}
        </p>

        {!compact && (
          <p className="mt-1 text-xs text-muted-foreground">
            {formatFileSize(attachment.size)}
            {attachment.mimeType
              ? ` · ${attachment.mimeType}`
              : ""}
          </p>
        )}
      </div>

      <a
        href={attachment.url}
        download={attachment.name}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Download ${attachment.name}`}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
      >
        <Download size={18} />
      </a>
    </div>
  );
}


// ==========================================
// 7. UNIVERSAL ATTACHMENT COMPONENT
// ==========================================

export function MediaAttachmentView({
  attachment,
  compact = false,
  onOpen,
}: MediaAttachmentProps) {
  switch (attachment.kind) {
    case "image":
      return (
        <MediaImage
          src={attachment.thumbnailUrl ?? attachment.url}
          alt={attachment.name}
          className="max-h-96 w-full"
          onClick={() => onOpen?.(attachment)}
        />
      );

    case "video":
      return (
        <MediaVideo
          src={attachment.url}
          poster={attachment.thumbnailUrl}
          className="max-h-96"
        />
      );

    case "audio":
      return (
        <MediaAudio
          src={attachment.url}
          title={attachment.name}
        />
      );

    case "file":
      return (
        <MediaFile
          attachment={attachment}
          compact={compact}
        />
      );

    default:
      return null;
  }
}


// ==========================================
// 8. MEDIA ATTACHMENT GRID
// ==========================================

interface MediaGalleryProps {
  attachments: readonly MediaAttachment[];
  onOpen?: (attachment: MediaAttachment) => void;
}

export function MediaGallery({
  attachments,
  onOpen,
}: MediaGalleryProps) {
  if (attachments.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {attachments.map((attachment) => (
        <div key={attachment.id} className="min-w-0">
          {attachment.kind === "image" ? (
            <MediaImage
              src={attachment.thumbnailUrl ?? attachment.url}
              alt={attachment.name}
              className="aspect-square w-full"
              onClick={() => onOpen?.(attachment)}
            />
          ) : (
            <MediaAttachmentView
              attachment={attachment}
              compact
              onOpen={onOpen}
            />
          )}
        </div>
      ))}
    </div>
  );
}


// ==========================================
// 9. MEDIA UTILITIES
// ==========================================

export const mediaUtils = {
  formatFileSize,
  formatDuration,
  getFileIcon,
};
