"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgeCheck, CheckCircle2, UserRound } from "lucide-react";
import { parseApiError } from "@/app/api/error";
import useAuthStore from "@/app/auth/stores/auth.store";
import { ImageDimensionsFields } from "@/app/components/form/ImageDimensionsFields";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import { validateImageDimensions } from "@/lib/form/image-dimensions";
import {
  DocsError,
  DocsFieldError,
  DocsPanel,
  FormActions,
  inputClassName,
} from "../components/AuthorUi";
import { useAuthorProfile } from "../hooks/useAuthorDashboard";
import type {
  AuthorProfile,
  AuthorProfileUpdatePayload,
} from "../types/author-dashboard.type";

const SOCIAL_FIELDS = [
  ["github_url", "GitHub URL"],
  ["linkedin_url", "LinkedIn URL"],
  ["twitter_url", "Twitter / X URL"],
  ["website_url", "Website URL"],
  ["youtube_url", "YouTube URL"],
  ["facebook_url", "Facebook URL"],
] as const;

function AuthorProfileForm({ profile }: { profile: AuthorProfile }) {
  const router = useRouter();
  const { updateProfile } = useAuthorProfile();
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [widthError, setWidthError] = useState("");
  const [heightError, setHeightError] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (picturePreview) URL.revokeObjectURL(picturePreview);
    setPictureFile(file);
    setPicturePreview(file ? URL.createObjectURL(file) : null);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavedNotice(false);
    const values = new FormData(event.currentTarget);

    const dimensions = validateImageDimensions(width, height, {
      width: "Width",
      height: "Height",
    });
    if (dimensions.hasError) {
      setWidthError(dimensions.widthError ?? "");
      setHeightError(dimensions.heightError ?? "");
      return;
    }

    setWidthError("");
    setHeightError("");

    const payload: AuthorProfileUpdatePayload = {
      name: String(values.get("name") ?? "").trim(),
      display_name: String(values.get("display_name") ?? "").trim(),
      specialty: String(values.get("specialty") ?? "").trim(),
      bio: String(values.get("bio") ?? "").trim(),
      displayPictureFile: pictureFile,
      width: dimensions.width,
      height: dimensions.height,
      github_url: String(values.get("github_url") ?? "").trim() || null,
      linkedin_url: String(values.get("linkedin_url") ?? "").trim() || null,
      twitter_url: String(values.get("twitter_url") ?? "").trim() || null,
      website_url: String(values.get("website_url") ?? "").trim() || null,
      youtube_url: String(values.get("youtube_url") ?? "").trim() || null,
      facebook_url: String(values.get("facebook_url") ?? "").trim() || null,
    };

    updateProfile.mutate(payload, {
      onSuccess: (updated) => {
        setSavedNotice(true);
        setPictureFile(null);
        useAuthStore.setState((prev) =>
          prev.user
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  name: updated.name,
                  author: updated,
                },
              }
            : prev,
        );
      },
    });
  };

  const fieldErrors = updateProfile.error
    ? parseApiError(updateProfile.error, "Unable to update profile.").fieldErrors
    : {};

  const avatarSrc =
    picturePreview ?? resolvePublicStorageUrl(profile.display_picture);

  return (
    <div className="space-y-5">
      {updateProfile.error && (
        <DocsError
          error={updateProfile.error}
          fallback="Unable to save profile changes."
          scrollIntoViewOnChange
        />
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-accent">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Profile updated successfully.</span>
        </div>
      )}

      <DocsPanel>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={profile.display_name}
                  className="h-16 w-16 rounded-full border border-border object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <UserRound className="h-7 w-7" aria-hidden="true" />
                </span>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-foreground">
                    {profile.display_name}
                  </h2>
                  {profile.is_verified && (
                    <BadgeCheck
                      className="h-4 w-4 text-primary"
                      aria-label="Verified author"
                    />
                  )}
                </div>
                <p className="text-xs text-foreground-muted">
                  {profile.email ?? profile.specialty}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-semibold ${
                profile.is_verified
                  ? "bg-accent/15 text-accent"
                  : "bg-background-alt text-foreground-muted border border-border"
              }`}
            >
              {profile.is_verified ? "Verified Author" : "Standard Author"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Full name</span>
              <input
                name="name"
                required
                maxLength={255}
                defaultValue={profile.name}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.name} />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Display name</span>
              <input
                name="display_name"
                required
                maxLength={255}
                defaultValue={profile.display_name}
                className={inputClassName}
              />
              <DocsFieldError message={fieldErrors.display_name} />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Specialty / Headline</span>
            <input
              name="specialty"
              required
              maxLength={255}
              defaultValue={profile.specialty}
              placeholder="Software Engineer | Entrepreneur | Tech Writer"
              className={inputClassName}
            />
            <DocsFieldError message={fieldErrors.specialty} />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Bio</span>
            <textarea
              name="bio"
              required
              rows={4}
              defaultValue={profile.bio}
              className={inputClassName}
            />
            <DocsFieldError message={fieldErrors.bio} />
          </label>

          <div className="space-y-2 rounded-xl border border-border bg-background-alt/40 p-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Profile photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="block w-full text-sm text-foreground-muted file:mr-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground"
              />
            </label>
            <DocsFieldError message={fieldErrors.display_picture} />
            <ImageDimensionsFields
              title="Photo dimensions (optional)"
              width={width}
              height={height}
              onWidthChange={(val) => {
                setWidth(val);
                if (widthError) setWidthError("");
              }}
              onHeightChange={(val) => {
                setHeight(val);
                if (heightError) setHeightError("");
              }}
              widthError={widthError || fieldErrors.display_picture_width}
              heightError={heightError || fieldErrors.display_picture_height}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {SOCIAL_FIELDS.map(([key, label]) => (
              <label key={key} className="block space-y-1.5">
                <span className="text-sm font-medium">{label}</span>
                <input
                  name={key}
                  type="url"
                  maxLength={255}
                  defaultValue={profile[key] ?? ""}
                  placeholder="https://"
                  className={inputClassName}
                />
                <DocsFieldError message={fieldErrors[key]} />
              </label>
            ))}
          </div>

          <FormActions
            onCancel={() => router.push("/author")}
            pending={updateProfile.isPending}
            submitLabel="Save profile"
          />
        </form>
      </DocsPanel>
    </div>
  );
}

export default function AuthorProfileClient() {
  const { profile, isLoading, error } = useAuthorProfile();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/author"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Author Studio
        </Link>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Public Identity
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          Author Profile
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Update your display name, specialty, bio, avatar, and social links
          shown across the blog and studio banner.
        </p>
      </div>

      {isLoading ? (
        <DocsPanel>
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading author profile...
          </div>
        </DocsPanel>
      ) : error || !profile ? (
        <DocsError
          error={error}
          fallback="Unable to load your author profile."
        />
      ) : (
        <AuthorProfileForm
          key={`${profile.id}-${profile.updated_at ?? ""}`}
          profile={profile}
        />
      )}
    </div>
  );
}
