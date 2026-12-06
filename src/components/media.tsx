"use client";

/* ==========================================
   ELORA — MEDIA COMPONENTS
   File #16 — Rose Editorial redesign
   ========================================== */

import { useState, type ReactNode } from "react";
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

export type MediaKind = "image" | "video" | "audio" | "file";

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

function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes < 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function getFileIcon(mimeType?: string): ReactNode {
  if (!mimeType) return <File size={21} strokeWidth={1.7} />;
  if (mimeType.startsWith("image/")) {
    return <FileImage size={21} strokeWidth={1.7} />;
  }
  if (mimeType.startsWith("video/")) {
    return <FileVideo size={21} strokeWidth={1.7} />;
  }
  if (mimeType.startsWith("audio/")) {
    return <FileAudio size={21} strokeWidth={1.7} />;
  }
  if (
    mimeType.includes("pdf") ||
    mimeType.includes("document") ||
    mimeType.includes("text")
  ) {
    return <FileText size={21} strokeWidth={1.7} />;
  }
  if (mimeType.includes("zip") || mimeType.includes("compressed")) {
    return <FileArchive size={21} strokeWidth={1.7} />;
  }
  return <File size={21} strokeWidth={1.7} />;
}

/* ==========================================
   IMAGE
   ========================================== */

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
        className={[
          "flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-surface-muted text-muted-foreground",
          className,
        ].join(" ")}
        role="img"
        aria-label="Image unavailable"
      >
        <div className="flex flex-col items-center gap-2">
          <ImageOff size={23} strokeWidth={1.6} />
          <span className="text-[11px] font-medium">Image unavailable</span>
        </div>
      </div>
    );
  }

  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );

  if (!onClick) {
    return (
      <div
        className={[
          "block overflow-hidden rounded-2xl bg-surface-muted",
          className,
        ].join(" ")}
      >
        {image}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View image: ${alt}`}
      className={[
        "group block overflow-hidden rounded-2xl bg-surface-muted text-left",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      ].join(" ")}
    >
      <span className="block h-full w-full transition-transform duration-300 group-hover:scale-[1.025]">
        {image}
      </span>
    </button>
  );
}

/* ==========================================
   VIDEO
   ========================================== */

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
    <div
      className={[
        "overflow-hidden rounded-2xl border border-border/70 bg-black shadow-sm",
        className,
      ].join(" ")}
    >
      <video
        src={src}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        className="max-h-[440px] w-full object-contain"
      >
        Your browser does not support video playback.
      </video>
    </div>
  );
}

/* ==========================================
   AUDIO
   ========================================== */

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
      className={[
        "flex min-w-0 items-center gap-3 rounded-2xl border border-border/80 bg-surface p-3 shadow-sm shadow-foreground/[0.02]",
        className,
      ].join(" ")}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.09] text-primary">
        <Play size={17} fill="currentColor" strokeWidth={1.6} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="mb-2 truncate text-xs font-semibold text-foreground">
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

/* ==========================================
   FILE
   ========================================== */

interface MediaFileProps {
  attachment: MediaAttachment;
  compact?: boolean;
}

export function MediaFile({
  attachment,
  compact = false,
}: MediaFileProps) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-border/80 bg-surface p-3 shadow-sm shadow-foreground/[0.02]">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
        {getFileIcon(attachment.mimeType)}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-foreground">
          {attachment.name}
        </p>

        {!compact && (
          <p className="mt-1 truncate text-[10px] text-muted-foreground">
            {formatFileSize(attachment.size)}
            {attachment.mimeType ? ` · ${attachment.mimeType}` : ""}
          </p>
        )}
      </div>

      <a
        href={attachment.url}
        download={attachment.name}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Download ${attachment.name}`}
        title="Download file"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Download size={17} strokeWidth={1.8} />
      </a>
    </div>
  );
}

/* ==========================================
   UNIVERSAL ATTACHMENT
   ========================================== */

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
          onClick={onOpen ? () => onOpen(attachment) : undefined}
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
      return <MediaFile attachment={attachment} compact={compact} />;

    default:
      return null;
  }
}

/* ==========================================
   MEDIA GALLERY
   ========================================== */

interface MediaGalleryProps {
  attachments: readonly MediaAttachment[];
  onOpen?: (attachment: MediaAttachment) => void;
}

export function MediaGallery({
  attachments,
  onOpen,
}: MediaGalleryProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {attachments.map((attachment) => (
        <div key={attachment.id} className="min-w-0">
          {attachment.kind === "image" ? (
            <MediaImage
              src={attachment.thumbnailUrl ?? attachment.url}
              alt={attachment.name}
              className="aspect-square w-full"
              onClick={onOpen ? () => onOpen(attachment) : undefined}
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

/* ==========================================
   MEDIA UTILITIES
   ========================================== */

export const mediaUtils = {
  formatFileSize,
  formatDuration,
  getFileIcon,
};