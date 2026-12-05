"use client";

/* ==========================================
   ELORA — UPDATES COMPONENT
   File #51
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
  Camera,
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
} from "lucide-react";

import {
  createClient,
} from "@/lib/supabase/client";

import {
  STORAGE_BUCKETS,
} from "@/lib/storage";

import type {
  StoryAudience,
  StoryType,
} from "@/types";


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
// 2. UPLOAD POLICIES
// ==========================================

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
];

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
  if (!file) {
    return "text";
  }

  return file.type.startsWith("video/")
    ? "video"
    : "image";
}


// ==========================================
// 3. DATE HELPERS
// ==========================================

function formatStoryTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function getRemainingTime(value: string): string {
  const difference =
    new Date(value).getTime() - Date.now();

  if (difference <= 0) {
    return "Expired";
  }

  const hours = Math.floor(difference / 3_600_000);
  const minutes = Math.floor(
    (difference % 3_600_000) / 60_000,
  );

  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }

  return `${Math.max(minutes, 1)}m left`;
}


// ==========================================
// 4. AVATAR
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
    medium: "size-12",
    large: "size-16",
  };

  return (
    <div
      className={[
        "shrink-0 rounded-full p-[2px]",
        viewed
          ? "bg-border"
          : "bg-gradient-to-tr from-primary via-accent to-primary",
      ].join(" ")}
    >
      <div
        className={[
          dimensions[size],
          "flex items-center justify-center overflow-hidden rounded-full border-2 border-surface bg-secondary font-semibold text-secondary-foreground",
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
// 5. STORY COMPOSER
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
  const [audience, setAudience] =
    useState<PublishAudience>("friends");

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);


  // ----------------------------------------
  // File preview lifecycle
  // ----------------------------------------

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);


  // ----------------------------------------
  // Select media
  // ----------------------------------------

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const selected = event.target.files?.[0] ?? null;

    setError(null);

    if (!selected) {
      setFile(null);
      return;
    }

    const isImage = IMAGE_TYPES.includes(selected.type);
    const isVideo = VIDEO_TYPES.includes(selected.type);

    if (!isImage && !isVideo) {
      setError("Choose a JPG, PNG, WebP, MP4 or WebM file.");
      event.target.value = "";
      return;
    }

    const maxSize = isVideo
      ? MAX_VIDEO_SIZE
      : MAX_IMAGE_SIZE;

    if (selected.size > maxSize) {
      setError(
        isVideo
          ? "Videos must be 25 MB or smaller."
          : "Images must be 10 MB or smaller.",
      );

      event.target.value = "";
      return;
    }

    setFile(selected);
  }


  // ----------------------------------------
  // Publish story
  // ----------------------------------------

  async function handlePublish(
    event: FormEvent<HTMLFormElement>,
  ) {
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
      // --------------------------------------
      // Upload media when provided
      // --------------------------------------

      if (file) {
        const extension = getFileExtension(file);

        if (!extension) {
          setError("This media format is not supported.");
          return;
        }

        const path = `${currentUserId}/${crypto.randomUUID()}.${extension}`;

        const { data: uploadData, error: uploadError } =
          await supabase.storage
            .from(STORAGE_BUCKETS.storyMedia)
            .upload(path, file, {
              cacheControl: "3600",
              contentType: file.type,
              upsert: false,
            });

        if (uploadError || !uploadData) {
          console.error("Story media upload failed:", uploadError);

          setError(
            "Your media could not be uploaded. Check Storage permissions and try again.",
          );
          return;
        }

        uploadedPath = uploadData.path;
      }


      // --------------------------------------
      // Create story record
      // --------------------------------------

      const storyType = getStoryType(file);

      const {
        data: createdStory,
        error: insertError,
      } = await supabase
        .from("stories")
        .insert({
          author_id: currentUserId,
          media_path: uploadedPath,
          text_content: safeText || null,
          story_type: storyType,
          audience,
          expires_at: new Date(
            Date.now() + 24 * 60 * 60 * 1000,
          ).toISOString(),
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

        setError("Your story could not be published.");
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


  // ----------------------------------------
  // Render composer
  // ----------------------------------------

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-composer-title"
        className="app-surface max-h-[92vh] w-full max-w-xl overflow-y-auto p-5 shadow-xl"
      >
        <header className="flex items-center justify-between">
          <div>
            <h2
              id="story-composer-title"
              className="text-lg font-bold"
            >
              Create an update
            </h2>

            <p className="mt-1 text-xs text-muted-foreground">
              Your update disappears after 24 hours.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={publishing}
            aria-label="Close story composer"
            className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-surface-muted"
          >
            <X size={19} />
          </button>
        </header>


        <form
          onSubmit={handlePublish}
          className="mt-5 space-y-4"
        >
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="What's happening?"
            maxLength={700}
            rows={5}
            className="w-full resize-y rounded-xl border border-input bg-surface-muted p-4 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
          />

          <div className="flex justify-end">
            <span className="text-xs text-muted-foreground">
              {text.length}/700
            </span>
          </div>


          {/* Media preview */}

          {previewUrl && file && (
            <div className="relative overflow-hidden rounded-xl bg-black">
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
                  setFile(null);

                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
                className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
                aria-label="Remove selected media"
              >
                <X size={16} />
              </button>
            </div>
          )}


          {/* Media selection */}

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
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-surface-muted text-sm font-medium transition hover:border-primary hover:text-primary"
          >
            <ImagePlus size={17} />
            {file ? "Choose different media" : "Add a photo or video"}
          </button>


          {/* Audience */}

          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              Who can see this update?
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAudience("friends")}
                className={[
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition",
                  audience === "friends"
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border text-muted-foreground hover:bg-surface-muted",
                ].join(" ")}
              >
                <Users size={16} />
                Friends
                {audience === "friends" && <Check size={15} />}
              </button>

              <button
                type="button"
                onClick={() => setAudience("everyone")}
                className={[
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition",
                  audience === "everyone"
                    ? "border-primary bg-secondary text-secondary-foreground"
                    : "border-border text-muted-foreground hover:bg-surface-muted",
                ].join(" ")}
              >
                Everyone
                {audience === "everyone" && <Check size={15} />}
              </button>
            </div>
          </div>


          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}


          <button
            type="submit"
            disabled={publishing}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {publishing ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Publishing...
              </>
            ) : (
              <>
                <Send size={17} />
                Share update
              </>
            )}
          </button>
        </form>
      </section>
    </div>
  );
}


// ==========================================
// 6. STORY CARD
// ==========================================

function StoryCard({
  story,
}: {
  story: StoryFeedItem;
}) {
  return (
    <Link
      href={`/updates/${story.id}`}
      className="group flex min-w-0 flex-col items-center gap-2 rounded-xl p-2 text-center transition hover:bg-surface-muted"
    >
      <Avatar
        author={story.author}
        size="large"
        viewed={story.viewed}
      />

      <span className="w-full truncate text-xs font-medium">
        {story.isOwnStory
          ? "Your update"
          : story.author.displayName}
      </span>

      <span className="text-[10px] text-muted-foreground">
        {story.viewed && !story.isOwnStory
          ? "Viewed"
          : story.isOwnStory
            ? `${story.viewCount} views`
            : "New update"}
      </span>
    </Link>
  );
}


// ==========================================
// 7. STORY PREVIEW CARD
// ==========================================

function StoryPreview({
  story,
}: {
  story: StoryFeedItem;
}) {
  return (
    <Link
      href={`/updates/${story.id}`}
      className="group app-surface flex min-w-0 items-center gap-3 p-3 transition hover:border-primary/40 hover:bg-surface-muted"
    >
      <Avatar
        author={story.author}
        size="medium"
        viewed={story.viewed}
      />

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

        <p className="mt-1 text-[10px] text-muted-foreground">
          {formatStoryTime(story.createdAt)}
        </p>
      </div>

      {story.mediaUrl && (
        <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
          {story.storyType === "video" ? (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Camera size={18} />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={story.mediaUrl}
              alt=""
              className="size-full object-cover"
            />
          )}
        </div>
      )}
    </Link>
  );
}


// ==========================================
// 8. MAIN UPDATES COMPONENT
// ==========================================

export default function Updates({
  currentUserId,
  stories,
}: UpdatesProps) {
  const router = useRouter();

  const [composerOpen, setComposerOpen] = useState(false);
  const [deletingStoryId, setDeletingStoryId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);


  // ----------------------------------------
  // Group stories by author
  // ----------------------------------------

  const groupedStories = new Map<string, StoryFeedItem[]>();

  for (const story of stories) {
    const existing = groupedStories.get(story.author.id) ?? [];
    existing.push(story);
    groupedStories.set(story.author.id, existing);
  }

  const authorGroups = [...groupedStories.values()]
    .map((items) => ({
      author: items[0].author,
      stories: items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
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


  // ----------------------------------------
  // Delete own story
  // ----------------------------------------

  async function handleDeleteStory(story: StoryFeedItem) {
    if (!story.isOwnStory) {
      return;
    }

    const confirmed = window.confirm(
      "Delete this update? This cannot be undone.",
    );

    if (!confirmed) {
      return;
    }

    setError(null);
    setDeletingStoryId(story.id);

    try {
      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("stories")
        .delete()
        .eq("id", story.id)
        .eq("author_id", currentUserId);

      if (deleteError) {
        console.error("Story deletion failed:", deleteError);
        setError("This update could not be deleted.");
        return;
      }

      if (story.mediaPath) {
        const { error: storageError } = await supabase.storage
          .from(STORAGE_BUCKETS.storyMedia)
          .remove([story.mediaPath]);

        if (storageError) {
          console.error(
            "Story media cleanup failed:",
            storageError,
          );
        }
      }

      router.refresh();
    } catch (deleteError) {
      console.error("Story deletion failed:", deleteError);
      setError("This update could not be deleted.");
    } finally {
      setDeletingStoryId(null);
    }
  }


  // ----------------------------------------
  // Render feed
  // ----------------------------------------

  const ownStories = stories.filter(
    (story) => story.author.id === currentUserId,
  );

  const otherStories = stories.filter(
    (story) => story.author.id !== currentUserId,
  );

  const latestOwnStory = ownStories[0];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-5 lg:p-8">

      {/* Heading */}

      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Stay connected
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Updates
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Share moments and see what your friends are up to.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-85"
        >
          <Plus size={17} />
          <span className="hidden sm:inline">Add update</span>
          <span className="sm:hidden">Add</span>
        </button>
      </header>


      {/* Feedback */}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}


      {/* Story avatars */}

      <section className="app-surface p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">
            Recent updates
          </h2>

          <span className="text-xs text-muted-foreground">
            {stories.length} active
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-2">
          {/* Add story */}

          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex min-w-[76px] flex-col items-center gap-2 rounded-xl p-2 text-center transition hover:bg-surface-muted"
          >
            <div className="relative">
              <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-primary/50 bg-secondary text-primary">
                {latestOwnStory ? (
                  <Avatar
                    author={latestOwnStory.author}
                    size="large"
                    viewed
                  />
                ) : (
                  <Plus size={24} />
                )}
              </div>

              <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-surface bg-primary text-primary-foreground">
                <Plus size={13} />
              </span>
            </div>

            <span className="text-xs font-medium">
              Your update
            </span>
          </button>


          {authorGroups
            .filter((group) => group.author.id !== currentUserId)
            .map((group) => {
              const latestStory = group.stories[0];

              return (
                <StoryCard
                  key={group.author.id}
                  story={latestStory}
                />
              );
            })}
        </div>
      </section>


      {/* Your own updates */}

      {ownStories.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">
              Your updates
            </h2>

            <span className="text-xs text-muted-foreground">
              {ownStories.length}
            </span>
          </div>

          {ownStories.map((story) => (
            <div
              key={story.id}
              className="app-surface flex items-center gap-3 p-3"
            >
              <Avatar
                author={story.author}
                size="medium"
                viewed
              />

              <Link
                href={`/updates/${story.id}`}
                className="min-w-0 flex-1"
              >
                <p className="text-sm font-semibold">
                  Your update
                </p>

                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {story.textContent ||
                    (story.storyType === "video"
                      ? "Video update"
                      : story.storyType === "image"
                        ? "Photo update"
                        : "Update")}
                </p>

                <p className="mt-1 text-[10px] text-muted-foreground">
                  {story.viewCount} views ·{" "}
                  {getRemainingTime(story.expiresAt)}
                </p>
              </Link>

              <Link
                href={`/updates/${story.id}`}
                aria-label="View your update"
                className="rounded-lg bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground"
              >
                View
              </Link>

              <button
                type="button"
                onClick={() => handleDeleteStory(story)}
                disabled={deletingStoryId === story.id}
                aria-label="Delete update"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
              >
                {deletingStoryId === story.id ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Trash2 size={17} />
                )}
              </button>
            </div>
          ))}
        </section>
      )}


      {/* Friends' updates */}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">
            Friends' updates
          </h2>

          <span className="text-xs text-muted-foreground">
            {otherStories.length}
          </span>
        </div>

        {otherStories.length === 0 ? (
          <div className="app-surface flex flex-col items-center px-5 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <Users size={25} />
            </div>

            <h3 className="mt-4 font-semibold">
              No updates yet
            </h3>

            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              When your friends share photos, videos or text updates,
              they will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {otherStories.map((story) => (
              <StoryPreview
                key={story.id}
                story={story}
              />
            ))}
          </div>
        )}
      </section>


      {/* Composer */}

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
    </div>
  );
}


// ==========================================
// 9. FULL STORY VIEWER
// ==========================================

export function StoryViewer({
  currentUserId,
  story,
}: StoryViewerProps) {
  const router = useRouter();

  const [remaining, setRemaining] = useState(
    getRemainingTime(story.expiresAt),
  );

  const [elapsed, setElapsed] = useState(0);

  const isOwnStory = story.author.id === currentUserId;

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


  const durationSeconds = story.storyType === "video"
    ? 30
    : 10;

  const progress = Math.min(
    100,
    (elapsed / durationSeconds) * 100,
  );

  const isVideo = story.storyType === "video";

  return (
    <main className="fixed inset-0 z-50 flex items-center justify-center bg-[#101018] p-0 sm:p-4">

      {/* Back navigation */}

      <Link
        href="/updates"
        aria-label="Back to updates"
        className="absolute left-4 top-4 z-20 flex size-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-black/55"
      >
        <ArrowLeft size={19} />
      </Link>


      {/* Story frame */}

      <section className="relative flex h-full max-h-[900px] w-full max-w-[520px] flex-col overflow-hidden bg-[#191923] sm:rounded-3xl">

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


        {/* Text-only background */}

        {!story.mediaUrl && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#5145a8] via-[#725fc7] to-[#29244e] p-8">
            <p className="whitespace-pre-wrap text-center text-2xl font-semibold leading-relaxed text-white sm:text-3xl">
              {story.textContent}
            </p>
          </div>
        )}


        {/* Text overlay on media */}

        {story.mediaUrl && story.textContent && (
          <div className="absolute inset-x-0 bottom-20 z-10 bg-gradient-to-t from-black/75 to-transparent px-6 pb-5 pt-16">
            <p className="whitespace-pre-wrap text-center text-lg font-semibold text-white">
              {story.textContent}
            </p>
          </div>
        )}


        {/* Top overlay */}

        <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/65 to-transparent p-4 pt-5">

          {/* Progress */}

          <div className="mb-4 h-1 overflow-hidden rounded-full bg-white/30">
            <div
              className="h-full rounded-full bg-white transition-[width] duration-1000"
              style={{ width: `${progress}%` }}
            />
          </div>


          {/* Author information */}

          <div className="flex items-center gap-3">
            <Avatar
              author={story.author}
              size="small"
              viewed
            />

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {story.author.displayName}
              </p>

              <p className="mt-0.5 text-[11px] text-white/70">
                {formatStoryTime(story.createdAt)}
              </p>
            </div>

            <span className="flex items-center gap-1 text-[11px] text-white/70">
              <Clock3 size={13} />
              {remaining}
            </span>

            <Link
              href="/updates"
              aria-label="Close story"
              className="flex size-9 items-center justify-center rounded-full bg-black/25 text-white transition hover:bg-black/45"
            >
              <X size={18} />
            </Link>
          </div>
        </div>


        {/* Author actions */}

        {isOwnStory && (
          <div className="absolute bottom-5 left-0 right-0 z-20 flex justify-center">
            <div className="rounded-full bg-black/45 px-4 py-2 text-xs font-medium text-white backdrop-blur">
              {story.viewCount} views
            </div>
          </div>
        )}


        {/* Story navigation */}

        <div className="absolute inset-y-0 left-0 z-10 w-1/4">
          <Link
            href="/updates"
            aria-label="Previous update"
            className="flex size-full items-center justify-start pl-3 text-white/50 transition hover:text-white"
          >
            <ChevronLeft size={25} />
          </Link>
        </div>

        <div className="absolute inset-y-0 right-0 z-10 w-1/4">
          <Link
            href="/updates"
            aria-label="Next update"
            className="flex size-full items-center justify-end pr-3 text-white/50 transition hover:text-white"
          >
            <ChevronRight size={25} />
          </Link>
        </div>

      </section>
    </main>
  );
}