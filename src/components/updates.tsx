
"use client";

/* ==========================================
   ELORA — UPDATES COMPONENT
   Redesigned — Rose Editorial
   ========================================== */

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ImagePlus,
  LoaderCircle,
  Plus,
  Send,
  Trash2,
  Users,
  X,
  Eye,
  Sparkles,
  Play,
  CirclePlus,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { STORAGE_BUCKETS } from "@/lib/storage";
import type { StoryAudience, StoryType } from "@/types";

// ==========================================
// 1. TYPES
// ==========================================

export interface StoryAuthor {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export interface StoryFeedItem {
  id: string;
  author: StoryAuthor;
  textContent: string | null;
  storyType: StoryType;
  audience: StoryAudience;
  createdAt: string;
  expiresAt: string;
  mediaPath: string | null;
  mediaUrl: string | null;
  viewed: boolean;
  viewCount: number;
  isOwnStory: boolean;
}

interface UpdatesProps {
  currentUserId: string;
  stories: StoryFeedItem[];
}

interface StoryViewerProps {
  currentUserId: string;
  story: StoryFeedItem;
}

type PublishAudience = "everyone" | "friends";

// ==========================================
// 2. CONSTANTS & HELPERS
// ==========================================

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];

function getFileExtension(file: File): string | null {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
  };

  return extensions[file.type] ?? null;
}

function getStoryType(file: File | null): StoryType {
  if (!file) return "text";
  return file.type.startsWith("video/") ? "video" : "image";
}

function formatStoryTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function getRemainingTime(value: string): string {
  const difference = new Date(value).getTime() - Date.now();

  if (difference <= 0) return "Expired";

  const hours = Math.floor(difference / 3_600_000);
  const minutes = Math.floor((difference % 3_600_000) / 60_000);

  if (hours > 0) return `${hours}h ${minutes}m left`;

  return `${Math.max(minutes, 1)}m left`;
}

// ==========================================
// 3. AVATAR
// ==========================================

function Avatar({
  author,
  size = "medium",
  viewed = false,
}: {
  author: StoryAuthor;
  size?: "small" | "medium" | "large";
  viewed?: boolean;
}) {
  const dimensions = {
    small: "size-9",
    medium: "size-11",
    large: "size-[68px]",
  };

  return (
    <div
      className={[
        "shrink-0 rounded-full p-[2.5px]",
        viewed
          ? "bg-border"
          : "bg-gradient-to-tr from-primary via-accent to-primary",
      ].join(" ")}
    >
      <div
        className={[
          dimensions[size],
          "flex items-center justify-center overflow-hidden rounded-full",
          "border-[2px] border-background bg-secondary",
          "font-semibold text-secondary-foreground",
        ].join(" ")}
      >
        {author.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={author.avatarUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          (author.displayName[0] ?? "E").toUpperCase()
        )}
      </div>
    </div>
  );
}

// ==========================================
// 4. STORY COMPOSER
// ==========================================

function StoryComposer({
  currentUserId,
  onPublished,
  onClose,
}: {
  currentUserId: string;
  onPublished: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [audience, setAudience] = useState<PublishAudience>("friends");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    },
    [],
  );

  function replacePreview(nextFile: File | null) {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    const nextPreviewUrl = nextFile
      ? URL.createObjectURL(nextFile)
      : null;

    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setFile(nextFile);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;

    setError(null);

    if (!selected) {
      replacePreview(null);
      return;
    }

    const isImage = IMAGE_TYPES.includes(selected.type);
    const isVideo = VIDEO_TYPES.includes(selected.type);

    if (!isImage && !isVideo) {
      setError("Choose a JPG, PNG, WebP, MP4 or WebM file.");
      event.target.value = "";
      return;
    }

    const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;

    if (selected.size > maxSize) {
      setError(
        isVideo
          ? "Videos must be 25 MB or smaller."
          : "Images must be 10 MB or smaller.",
      );
      event.target.value = "";
      return;
    }

    replacePreview(selected);
  }

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const safeText = text.trim();

    if (!safeText && !file) {
      setError("Write something or select a photo or video.");
      return;
    }

    if (safeText.length > 700) {
      setError("Your story text must be 700 characters or fewer.");
      return;
    }

    setPublishing(true);

    const supabase = createClient();
    let uploadedPath: string | null = null;

    try {
      if (file) {
        const extension = getFileExtension(file);

        if (!extension) {
          setError("This media format is not supported.");
          return;
        }

        const path = `${currentUserId}/${crypto.randomUUID()}.${extension}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKETS.storyMedia)
          .upload(path, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });

        if (uploadError || !uploadData) {
          console.error("Story media upload failed:", uploadError);
          setError(
            uploadError?.message
              ? `Media upload failed: ${uploadError.message}`
              : "Your media could not be uploaded. Check Storage permissions and try again.",
          );
          return;
        }

        uploadedPath = uploadData.path;
      }

      const storyType = getStoryType(file);

      const { data: createdStory, error: insertError } = await supabase
        .from("stories")
        .insert({
          author_id: currentUserId,
          media_path: uploadedPath,
          text_content: safeText || null,
          story_type: storyType,
          audience,
        })
        .select("id")
        .single();

      if (insertError || !createdStory) {
        console.error("Story creation failed:", insertError);

        if (uploadedPath) {
          const { error: cleanupError } = await supabase.storage
            .from(STORAGE_BUCKETS.storyMedia)
            .remove([uploadedPath]);

          if (cleanupError) {
            console.error(
              "Failed to clean up unpublished story media:",
              cleanupError,
            );
          }
        }

        setError(
          insertError?.message
            ? `Story could not be published: ${insertError.message}`
            : "Your story could not be published.",
        );
        return;
      }

      onPublished();
    } catch (publishError) {
      console.error("Story publishing failed:", publishError);
      setError("Something went wrong while publishing your story.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-3 backdrop-blur-md"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !publishing) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-composer-title"
        className="app-surface relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-border/70 p-5 shadow-2xl sm:p-7"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex size-10 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Sparkles size={19} />
            </div>

            <h2
              id="story-composer-title"
              className="text-xl font-bold tracking-tight"
            >
              Create an update
            </h2>

            <p className="mt-1.5 text-sm text-muted-foreground">
              Share a little moment with your people.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={publishing}
            aria-label="Close story composer"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handlePublish} className="mt-6 space-y-5">
          <div className="rounded-2xl border border-border/70 bg-surface-muted/50 p-3 transition focus-within:border-primary/50">
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="What's happening in your world?"
              maxLength={700}
              rows={4}
              className="min-h-28 w-full resize-y bg-transparent p-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70"
            />

            <div className="flex items-center justify-between border-t border-border/60 px-2 pt-3">
              <span className="text-xs text-muted-foreground">
                Keep it in the moment.
              </span>
              <span
                className={[
                  "text-xs tabular-nums",
                  text.length > 650
                    ? "font-semibold text-primary"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                {text.length}/700
              </span>
            </div>
          </div>

          {previewUrl && file && (
            <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-black">
              {file.type.startsWith("video/") ? (
                <video
                  src={previewUrl}
                  controls
                  className="max-h-72 w-full object-contain"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Story preview"
                  className="max-h-72 w-full object-contain"
                />
              )}

              <button
                type="button"
                onClick={() => {
                  replacePreview(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur transition hover:bg-black"
                aria-label="Remove selected media"
              >
                <X size={17} />
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group flex min-h-20 w-full items-center gap-4 rounded-2xl border border-dashed border-border bg-surface-muted/40 px-4 py-3 text-left transition hover:border-primary/60 hover:bg-secondary/50"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary transition group-hover:scale-105">
              <ImagePlus size={20} />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {file ? "Choose different media" : "Add a photo or video"}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Images up to 10 MB · Videos up to 25 MB
              </span>
            </span>

            <ChevronRight
              size={17}
              className="shrink-0 text-muted-foreground"
            />
          </button>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">Share with</p>
              <span className="text-xs text-muted-foreground">
                Choose your audience
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAudience("friends")}
                className={[
                  "flex items-center gap-3 rounded-2xl border p-3 text-left transition",
                  audience === "friends"
                    ? "border-primary/60 bg-secondary/70"
                    : "border-border bg-surface-muted/40 hover:bg-surface-muted",
                ].join(" ")}
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-background text-primary">
                  <Users size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Friends</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    Your connections
                  </span>
                </span>
                {audience === "friends" && (
                  <Check size={16} className="text-primary" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setAudience("everyone")}
                className={[
                  "flex items-center gap-3 rounded-2xl border p-3 text-left transition",
                  audience === "everyone"
                    ? "border-primary/60 bg-secondary/70"
                    : "border-border bg-surface-muted/40 hover:bg-surface-muted",
                ].join(" ")}
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-background text-primary">
                  <Sparkles size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Everyone</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    Public audience
                  </span>
                </span>
                {audience === "everyone" && (
                  <Check size={16} className="text-primary" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={publishing}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {publishing ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Publishing your update...
              </>
            ) : (
              <>
                <Send size={17} />
                Share update
              </>
            )}
          </button>

          <p className="text-center text-[11px] text-muted-foreground">
            Your update will disappear after 24 hours.
          </p>
        </form>
      </section>
    </div>
  );
}

// ==========================================
// 5. STORY CARD
// ==========================================

function StoryCard({ story }: { story: StoryFeedItem }) {
  return (
    <Link
      href={`/updates/${story.id}`}
      className="group flex w-[82px] shrink-0 flex-col items-center gap-2 rounded-2xl p-2 text-center transition hover:bg-surface-muted"
    >
      <div className="transition duration-300 group-hover:-translate-y-1">
        <Avatar author={story.author} size="large" viewed={story.viewed} />
      </div>

      <span className="w-full truncate text-xs font-semibold">
        {story.author.displayName}
      </span>

      <span className="text-[10px] text-muted-foreground">
        {story.viewed ? "Viewed" : "New update"}
      </span>
    </Link>
  );
}

// ==========================================
// 6. STORY PREVIEW CARD
// ==========================================

function StoryPreview({ story }: { story: StoryFeedItem }) {
  return (
    <Link
      href={`/updates/${story.id}`}
      className="group app-surface flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 p-3 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm sm:p-4"
    >
      <Avatar author={story.author} size="medium" viewed={story.viewed} />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {story.author.displayName}
        </p>

        <p className="mt-1 truncate text-xs text-muted-foreground">
          {story.textContent ||
            (story.storyType === "video"
              ? "Video update"
              : story.storyType === "image"
                ? "Photo update"
                : "New update")}
        </p>

        <p className="mt-1.5 text-[10px] text-muted-foreground">
          {formatStoryTime(story.createdAt)}
        </p>
      </div>

      {story.mediaUrl && (
        <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted">
          {story.storyType === "video" ? (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Play size={19} />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={story.mediaUrl}
              alt=""
              className="size-full object-cover transition duration-500 group-hover:scale-110"
            />
          )}
        </div>
      )}
    </Link>
  );
}

// ==========================================
// 7. MAIN UPDATES COMPONENT
// ==========================================

export default function Updates({ currentUserId, stories }: UpdatesProps) {
  const router = useRouter();

  const [composerOpen, setComposerOpen] = useState(false);
  const [optimisticallyDeletedStories, setOptimisticallyDeletedStories] =
    useState<Set<string>>(() => new Set());
  const [deletingStoryId, setDeletingStoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleStories = stories.filter(
    (story) => !optimisticallyDeletedStories.has(story.id),
  );
  const groupedStories = new Map<string, StoryFeedItem[]>();

  for (const story of visibleStories) {
    const existing = groupedStories.get(story.author.id) ?? [];
    existing.push(story);
    groupedStories.set(story.author.id, existing);
  }

  const authorGroups = [...groupedStories.values()]
    .map((items) => ({
      author: items[0].author,
      stories: items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    }))
    .sort((a, b) => {
      if (a.author.id === currentUserId) return -1;
      if (b.author.id === currentUserId) return 1;

      const aHasUnviewed = a.stories.some((story) => !story.viewed);
      const bHasUnviewed = b.stories.some((story) => !story.viewed);

      if (aHasUnviewed !== bHasUnviewed) {
        return aHasUnviewed ? -1 : 1;
      }

      return (
        new Date(b.stories[0].createdAt).getTime() -
        new Date(a.stories[0].createdAt).getTime()
      );
    });

  async function handleDeleteStory(story: StoryFeedItem) {
    if (!story.isOwnStory) return;

    const confirmed = window.confirm(
      "Delete this update? This cannot be undone.",
    );

    if (!confirmed) return;

    setError(null);
    setDeletingStoryId(story.id);
    setOptimisticallyDeletedStories((current) => new Set(current).add(story.id));

    try {
      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("stories")
        .delete()
        .eq("id", story.id)
        .eq("author_id", currentUserId);

      if (deleteError) {
        console.error("Story deletion failed:", deleteError);
        setOptimisticallyDeletedStories((current) => {
          const next = new Set(current);
          next.delete(story.id);
          return next;
        });
        setError("This update could not be deleted.");
        return;
      }

      if (story.mediaPath) {
        const { error: storageError } = await supabase.storage
          .from(STORAGE_BUCKETS.storyMedia)
          .remove([story.mediaPath]);

        if (storageError) {
          console.error("Story media cleanup failed:", storageError);
        }
      }

    } catch (deleteError) {
      console.error("Story deletion failed:", deleteError);
      setOptimisticallyDeletedStories((current) => {
        const next = new Set(current);
        next.delete(story.id);
        return next;
      });
      setError("This update could not be deleted.");
    } finally {
      setDeletingStoryId(null);
    }
  }

  const ownStories = visibleStories.filter(
    (story) => story.author.id === currentUserId,
  );

  const otherStories = visibleStories.filter(
    (story) => story.author.id !== currentUserId,
  );

  const latestOwnStory = ownStories[0];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
      {/* Page heading */}

      <header className="relative overflow-hidden rounded-[28px] border border-border/60 bg-gradient-to-br from-secondary/80 via-background to-surface-muted p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-background/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-primary">
              <Sparkles size={12} />
              Stay connected
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Updates<span className="text-primary">.</span>
            </h1>

            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Little moments, shared memories, and a glimpse into your
              friends&apos; worlds.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:brightness-95"
          >
            <Plus size={18} />
            Create update
          </button>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center gap-4 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" />
            {stories.length} active {stories.length === 1 ? "update" : "updates"}
          </span>
          <span className="flex items-center gap-2">
            <Clock3 size={13} />
            Updates disappear after 24 hours
          </span>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Recent stories */}

      <section className="app-surface overflow-hidden rounded-[26px] border border-border/60 p-4 sm:p-5">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Recent updates
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Catch up with the people you follow.
            </p>
          </div>

          <span className="rounded-full bg-secondary px-3 py-1.5 text-[11px] font-semibold text-secondary-foreground">
            {authorGroups.length} people
          </span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="group flex w-[82px] shrink-0 flex-col items-center gap-2 rounded-2xl p-2 text-center transition hover:bg-surface-muted"
          >
            <div className="relative flex size-[73px] items-center justify-center rounded-full border-2 border-dashed border-primary/45 bg-secondary/70 text-primary transition group-hover:border-primary group-hover:bg-secondary">
              {latestOwnStory ? (
                <Avatar author={latestOwnStory.author} size="large" viewed />
              ) : (
                <CirclePlus size={27} />
              )}

              <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
                <Plus size={13} />
              </span>
            </div>

            <span className="w-full truncate text-xs font-semibold">
              Your update
            </span>
            <span className="text-[10px] text-muted-foreground">
              Add a moment
            </span>
          </button>

          {authorGroups
            .filter((group) => group.author.id !== currentUserId)
            .map((group) => (
              <StoryCard
                key={group.author.id}
                story={group.stories[0]}
              />
            ))}
        </div>
      </section>

      {/* Your updates */}

      {ownStories.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Your updates
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Moments you&apos;ve shared recently.
              </p>
            </div>

            <span className="text-xs font-medium text-muted-foreground">
              {ownStories.length} {ownStories.length === 1 ? "story" : "stories"}
            </span>
          </div>

          <div className="grid gap-3">
            {ownStories.map((story) => (
              <article
                key={story.id}
                className="app-surface flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 p-3 transition hover:border-primary/30 sm:gap-4 sm:p-4"
              >
                <Avatar author={story.author} size="medium" viewed />

                <Link
                  href={`/updates/${story.id}`}
                  className="min-w-0 flex-1"
                >
                  <p className="text-sm font-semibold">Your update</p>

                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {story.textContent ||
                      (story.storyType === "video"
                        ? "Video update"
                        : story.storyType === "image"
                          ? "Photo update"
                          : "Update")}
                  </p>

                  <p className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Eye size={12} />
                      {story.viewCount} views
                    </span>
                    <span className="size-1 rounded-full bg-border" />
                    <span className="inline-flex items-center gap-1">
                      <Clock3 size={12} />
                      {getRemainingTime(story.expiresAt)}
                    </span>
                  </p>
                </Link>

                <Link
                  href={`/updates/${story.id}`}
                  aria-label="View your update"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground transition hover:bg-primary hover:text-primary-foreground"
                >
                  <Eye size={16} />
                </Link>

                <button
                  type="button"
                  onClick={() => handleDeleteStory(story)}
                  disabled={deletingStoryId === story.id}
                  aria-label="Delete update"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                >
                  {deletingStoryId === story.id ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <Trash2 size={17} />
                  )}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Friends' updates */}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              Friends&apos; updates
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              See what everyone has been sharing.
            </p>
          </div>

          <span className="text-xs font-medium text-muted-foreground">
            {otherStories.length} {otherStories.length === 1 ? "update" : "updates"}
          </span>
        </div>

        {otherStories.length === 0 ? (
          <div className="app-surface relative overflow-hidden rounded-[26px] border border-border/60 px-5 py-12 text-center sm:py-16">
            <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-primary/10 blur-3xl" />

            <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl bg-secondary text-primary">
              <Users size={26} />
            </div>

            <h3 className="relative mt-5 text-base font-bold">
              A little quiet here
            </h3>

            <p className="relative mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              When your friends share photos, videos or text updates, their
              moments will appear here.
            </p>

            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="relative mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-semibold transition hover:border-primary/40 hover:text-primary"
            >
              <Plus size={15} />
              Share your first update
            </button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {otherStories.map((story) => (
              <StoryPreview key={story.id} story={story} />
            ))}
          </div>
        )}
      </section>

      {composerOpen && (
        <StoryComposer
          currentUserId={currentUserId}
          onClose={() => setComposerOpen(false)}
          onPublished={() => {
            setComposerOpen(false);
            router.refresh();
          }}
        />
      )}
    </main>
  );
}

// ==========================================
// 8. FULL STORY VIEWER
// ==========================================

export function StoryViewer({ currentUserId, story }: StoryViewerProps) {
  const router = useRouter();

  const [remaining, setRemaining] = useState(
    getRemainingTime(story.expiresAt),
  );

  const [elapsed, setElapsed] = useState(0);

  const isOwnStory = story.author.id === currentUserId;
  const isVideo = story.storyType === "video";

  useEffect(() => {
    const interval = window.setInterval(() => {
      setElapsed((current) => current + 1);
      setRemaining(getRemainingTime(story.expiresAt));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [story.expiresAt]);

  useEffect(() => {
    if (remaining === "Expired") {
      router.replace("/updates");
    }
  }, [remaining, router]);

  const durationSeconds = isVideo ? 30 : 10;
  const progress = Math.min(100, (elapsed / durationSeconds) * 100);

  return (
    <main className="fixed inset-0 z-50 flex items-center justify-center bg-[#17141a] p-0 sm:p-4">
      <Link
        href="/updates"
        aria-label="Back to updates"
        className="absolute left-4 top-4 z-30 flex size-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/60"
      >
        <ArrowLeft size={19} />
      </Link>

      <section className="relative flex h-full max-h-[920px] w-full max-w-[520px] flex-col overflow-hidden bg-[#211d25] sm:rounded-[28px] sm:shadow-2xl">
        {/* Media */}

        {story.mediaUrl && isVideo ? (
          <video
            src={story.mediaUrl}
            autoPlay
            playsInline
            controls
            onEnded={() => router.push("/updates")}
            className="absolute inset-0 size-full object-contain"
          />
        ) : story.mediaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={story.mediaUrl}
            alt="Story media"
            className="absolute inset-0 size-full object-contain"
          />
        ) : null}

        {/* Text-only story */}

        {!story.mediaUrl && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#6d4c68] via-[#9a6b83] to-[#493b55] p-8">
            <div className="absolute left-8 top-1/4 size-36 rounded-full bg-white/10 blur-3xl" />
            <p className="relative whitespace-pre-wrap text-center font-serif text-2xl font-semibold leading-relaxed text-white sm:text-3xl">
              {story.textContent}
            </p>
          </div>
        )}

        {/* Text over media */}

        {story.mediaUrl && story.textContent && (
          <div className="absolute inset-x-0 bottom-16 z-10 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-6 pb-6 pt-20">
            <p className="whitespace-pre-wrap text-center text-lg font-semibold leading-relaxed text-white">
              {story.textContent}
            </p>
          </div>
        )}

        {/* Header overlay */}

        <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/70 to-transparent p-4 pt-5">
          <div className="mb-4 h-1 overflow-hidden rounded-full bg-white/30">
            <div
              className="h-full rounded-full bg-white transition-[width] duration-1000 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center gap-3">
            <Avatar author={story.author} size="small" viewed />

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {story.author.displayName}
              </p>

              <p className="mt-0.5 text-[11px] text-white/70">
                {formatStoryTime(story.createdAt)}
              </p>
            </div>

            <span className="flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-1.5 text-[10px] text-white/80 backdrop-blur">
              <Clock3 size={12} />
              {remaining}
            </span>

            <Link
              href="/updates"
              aria-label="Close story"
              className="flex size-9 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/50"
            >
              <X size={18} />
            </Link>
          </div>
        </div>

        {/* Own story views */}

        {isOwnStory && (
          <div className="absolute bottom-5 left-0 right-0 z-20 flex justify-center">
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/45 px-4 py-2 text-xs font-medium text-white backdrop-blur-md">
              <Eye size={14} />
              {story.viewCount} views
            </div>
          </div>
        )}

        {/* Navigation hit areas */}

        <div className="absolute inset-y-0 left-0 z-10 w-[18%]">
          <Link
            href="/updates"
            aria-label="Previous update"
            className="flex size-full items-center justify-start pl-3 text-white/30 transition hover:text-white/80"
          >
            <ChevronLeft size={25} />
          </Link>
        </div>

        <div className="absolute inset-y-0 right-0 z-10 w-[18%]">
          <Link
            href="/updates"
            aria-label="Next update"
            className="flex size-full items-center justify-end pr-3 text-white/30 transition hover:text-white/80"
          >
            <ChevronRight size={25} />
          </Link>
        </div>
      </section>
    </main>
  );
}
