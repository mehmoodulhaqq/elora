
"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  ImagePlus,
  LoaderCircle,
  LogOut,
  Save,
  Settings,
  UserRound,
  X,
} from "lucide-react";

import { uploadAvatarAction, uploadBannerAction } from "@/app/actions/media";
import {
  isValidUsername,
  normalizePlainText,
  normalizeUsername,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types";

interface ProfileScreenProps {
  profile: Profile;
  avatarUrl: string | null;
  bannerUrl: string | null;
}

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const MAX_BANNER_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ProfileScreen({
  profile,
  avatarUrl: initialAvatarUrl,
  bannerUrl: initialBannerUrl,
}: ProfileScreenProps) {
  const router = useRouter();

  const [displayName, setDisplayName] = useState(
    profile.display_name ?? "",
  );
  const [username, setUsername] = useState(profile.username ?? "");
  const [about, setAbout] = useState(profile.about ?? "");

  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);
  const [bannerUrl, setBannerUrl] = useState(initialBannerUrl);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Keep local state in sync after a server refresh.
  useEffect(() => {
    setDisplayName(profile.display_name ?? "");
    setUsername(profile.username ?? "");
    setAbout(profile.about ?? "");
    setAvatarUrl(initialAvatarUrl);
    setBannerUrl(initialBannerUrl);
  }, [
    profile.display_name,
    profile.username,
    profile.about,
    initialAvatarUrl,
    initialBannerUrl,
  ]);

  // Release temporary preview URLs when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    };
  }, [bannerPreview]);

  function clearFeedback() {
    setError(null);
    setMessage(null);
  }

  function validateImage(file: File, kind: "avatar" | "banner") {
    const maxSize =
      kind === "avatar" ? MAX_AVATAR_SIZE : MAX_BANNER_SIZE;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return "Choose a JPG, PNG or WebP image.";
    }

    if (file.size > maxSize) {
      return kind === "avatar"
        ? "Your profile picture must be smaller than 5 MB."
        : "Your banner must be smaller than 10 MB.";
    }

    if (file.size === 0) {
      return "The selected image is empty.";
    }

    return null;
  }

  async function handleAvatarChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) return;

    clearFeedback();

    const validationError = validateImage(file, "avatar");
    if (validationError) {
      setError(validationError);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setUploadingAvatar(true);

    try {
      const result = await uploadAvatarAction(file);

      if (!result.success || !result.data) {
        setAvatarPreview(null);
        setError(result.error ?? "Your profile picture could not be uploaded.");
        return;
      }

      setAvatarUrl(result.data.url);
      setAvatarPreview(null);
      setMessage("Your profile picture has been updated.");
      router.refresh();
    } catch (uploadError) {
      console.error("Avatar upload failed:", uploadError);
      setAvatarPreview(null);
      setError("Your profile picture could not be uploaded. Please try again.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleBannerChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) return;

    clearFeedback();

    const validationError = validateImage(file, "banner");
    if (validationError) {
      setError(validationError);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setBannerPreview(previewUrl);
    setUploadingBanner(true);

    try {
      const result = await uploadBannerAction(file);

      if (!result.success || !result.data) {
        setBannerPreview(null);
        setError(result.error ?? "Your banner could not be uploaded.");
        return;
      }

      setBannerUrl(result.data.url);
      setBannerPreview(null);
      setMessage("Your profile banner has been updated.");
      router.refresh();
    } catch (uploadError) {
      console.error("Banner upload failed:", uploadError);
      setBannerPreview(null);
      setError("Your banner could not be uploaded. Please try again.");
    } finally {
      setUploadingBanner(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearFeedback();

    const safeDisplayName = normalizePlainText(displayName, 40);
    const safeUsername = normalizeUsername(username);
    const safeAbout = normalizePlainText(about, 160);

    if (safeDisplayName.length < 2) {
      setError("Your display name must contain at least two characters.");
      return;
    }

    if (safeUsername && !isValidUsername(safeUsername)) {
      setError(
        "Your username must be 3–24 characters and contain only lowercase letters, numbers or underscores.",
      );
      return;
    }

    setSaving(true);

    try {
      const supabase = createClient();

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          display_name: safeDisplayName,
          username: safeUsername || null,
          about: safeAbout || null,
        })
        .eq("id", profile.id)
        .select("id")
        .maybeSingle();

      if (updateError || !data) {
        if (updateError?.code === "23505") {
          setError("That username is already taken.");
        } else {
          setError("Your profile could not be saved. Please try again.");
        }
        return;
      }

      setDisplayName(safeDisplayName);
      setUsername(safeUsername);
      setAbout(safeAbout);
      setEditing(false);
      setMessage("Your profile has been updated.");

      router.refresh();
    } catch (saveError) {
      console.error("Profile update failed:", saveError);
      setError("Your profile could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function cancelEditing() {
    setDisplayName(profile.display_name ?? "");
    setUsername(profile.username ?? "");
    setAbout(profile.about ?? "");
    setEditing(false);
    clearFeedback();
  }

  async function handleSignOut() {
    const confirmed = window.confirm(
      "Are you sure you want to log out of Elora?",
    );

    if (!confirmed) return;

    setSigningOut(true);
    clearFeedback();

    try {
      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        throw signOutError;
      }

      router.replace("/welcome");
      router.refresh();
    } catch (signOutError) {
      console.error("Sign out failed:", signOutError);
      setError("You could not be logged out. Please try again.");
      setSigningOut(false);
    }
  }

  const visibleAvatar = avatarPreview ?? avatarUrl;
  const visibleBanner = bannerPreview ?? bannerUrl;
  const visibleName = displayName || "Your profile";
  const joinedDate = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.created_at));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-3 sm:p-5 lg:p-8">
      <header className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Your account
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your identity and connections on Elora
          </p>
        </div>

        <Link
          href="/profile/settings"
          aria-label="Open settings"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
        >
          <Settings size={19} />
        </Link>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {message}
        </p>
      )}

      <section className="app-surface overflow-hidden">
        {/* Fixed-height banner frame: image dimensions never control layout. */}
        <div className="relative aspect-[3/1] min-h-32 max-h-64 w-full overflow-hidden bg-gradient-to-br from-primary/35 via-secondary to-accent">
          {visibleBanner && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={visibleBanner}
              alt="Profile banner"
              className="absolute inset-0 size-full object-cover object-center"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />

          <label className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-black/45 px-3 py-2 text-xs font-semibold text-white shadow-sm backdrop-blur transition hover:bg-black/60">
            {uploadingBanner ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              <Camera size={15} />
            )}
            {uploadingBanner ? "Uploading..." : "Change banner"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBannerChange}
              disabled={uploadingBanner}
              className="sr-only"
            />
          </label>

          {uploadingBanner && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/30">
              <div className="h-full w-1/3 animate-pulse bg-white" />
            </div>
          )}
        </div>

        <div className="px-5 pb-5 sm:px-6">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
            <div className="relative size-24 shrink-0 overflow-hidden rounded-3xl border-4 border-surface bg-secondary shadow-lg sm:size-28">
              {visibleAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={visibleAvatar}
                  alt={`${visibleName}'s profile picture`}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-3xl font-bold text-secondary-foreground">
                  {(visibleName[0] ?? "E").toUpperCase()}
                </div>
              )}

              {uploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <LoaderCircle size={23} className="animate-spin" />
                </div>
              )}
            </div>

            <label className="mb-1 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-xs font-semibold text-secondary-foreground transition hover:opacity-80">
              {uploadingAvatar ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <ImagePlus size={15} />
              )}
              {uploadingAvatar ? "Uploading..." : "Change picture"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
                className="sr-only"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold">{visibleName}</h2>
              {username && (
                <p className="mt-1 text-sm text-muted-foreground">
                  @{username}
                </p>
              )}
              {about && (
                <p className="mt-3 max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                  {about}
                </p>
              )}
              <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <UserRound size={14} />
                Joined {joinedDate}
              </p>
            </div>

            {!editing && (
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setEditing(true);
                }}
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold transition hover:bg-surface-muted"
              >
                Edit profile
              </button>
            )}
          </div>
        </div>
      </section>

      {editing && (
        <section className="app-surface p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Edit profile</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Update how people see you on Elora.
              </p>
            </div>
            <button
              type="button"
              onClick={cancelEditing}
              aria-label="Cancel editing"
              className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-muted"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label
                htmlFor="profile-display-name"
                className="mb-2 block text-xs font-semibold text-muted-foreground"
              >
                Display name
              </label>
              <input
                id="profile-display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={40}
                required
                className="h-11 w-full rounded-xl border border-input bg-surface-muted px-4 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-username"
                className="mb-2 block text-xs font-semibold text-muted-foreground"
              >
                Username
              </label>
              <div className="flex h-11 items-center rounded-xl border border-input bg-surface-muted px-4 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
                <span className="mr-1 text-sm text-muted-foreground">@</span>
                <input
                  id="profile-username"
                  value={username}
                  onChange={(event) =>
                    setUsername(event.target.value.toLowerCase())
                  }
                  maxLength={24}
                  autoComplete="username"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                3–24 characters. Use lowercase letters, numbers and underscores.
              </p>
            </div>

            <div>
              <label
                htmlFor="profile-about"
                className="mb-2 block text-xs font-semibold text-muted-foreground"
              >
                About
              </label>
              <textarea
                id="profile-about"
                value={about}
                onChange={(event) => setAbout(event.target.value)}
                maxLength={160}
                rows={3}
                placeholder="Tell people a little about yourself..."
                className="w-full resize-y rounded-xl border border-input bg-surface-muted px-4 py-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
              />
              <p className="mt-2 text-right text-[11px] text-muted-foreground">
                {about.length}/160
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="h-11 rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-surface-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingAvatar || uploadingBanner}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="app-surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Account settings</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage your privacy, appearance and preferences.
          </p>
        </div>
        <Link
          href="/profile/settings"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-secondary px-4 text-xs font-semibold text-secondary-foreground transition hover:opacity-80"
        >
          <Settings size={15} />
          Open settings
        </Link>
      </section>

      <section className="flex justify-end">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-destructive transition hover:bg-destructive/5 disabled:opacity-50"
        >
          {signingOut ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <LogOut size={15} />
          )}
          {signingOut ? "Logging out..." : "Log out"}
        </button>
      </section>
    </main>
  );
}
