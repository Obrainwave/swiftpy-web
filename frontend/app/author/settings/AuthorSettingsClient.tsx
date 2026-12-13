"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Settings } from "lucide-react";
import {
  DocsError,
  DocsPanel,
  FormActions,
} from "../components/AuthorUi";
import { useAuthorProfile } from "../hooks/useAuthorDashboard";
import type { AuthorProfile } from "../types/author-dashboard.type";

function AuthorSettingsForm({ profile }: { profile: AuthorProfile }) {
  const router = useRouter();
  const { updateSettings } = useAuthorProfile();
  const [notifyComments, setNotifyComments] = useState(
    profile.notify_comments ?? true,
  );
  const [notifyFollowers, setNotifyFollowers] = useState(
    profile.notify_followers ?? true,
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavedNotice(false);
    updateSettings.mutate(
      {
        notify_comments: notifyComments,
        notify_followers: notifyFollowers,
      },
      {
        onSuccess: () => setSavedNotice(true),
      },
    );
  };

  return (
    <div className="space-y-5">
      {updateSettings.error && (
        <DocsError
          error={updateSettings.error}
          fallback="Unable to save preferences."
        />
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-accent">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Notification preferences saved.</span>
        </div>
      )}

      <DocsPanel>
        <form onSubmit={submit} className="space-y-5 p-6">
          <div className="flex items-center gap-2 border-b border-border pb-4">
            <Settings className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-base font-bold text-foreground">
              Notification Preferences
            </h2>
          </div>

          <label className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background-alt/40 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Comment alerts
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Show notifications when readers comment on your published posts.
              </p>
            </div>
            <input
              type="checkbox"
              checked={notifyComments}
              onChange={(event) => {
                setNotifyComments(event.target.checked);
                setSavedNotice(false);
              }}
              className="mt-1 h-4 w-4 accent-primary"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background-alt/40 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-foreground">
                New follower alerts
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Surface follower milestones inside your Author Studio inbox.
              </p>
            </div>
            <input
              type="checkbox"
              checked={notifyFollowers}
              onChange={(event) => {
                setNotifyFollowers(event.target.checked);
                setSavedNotice(false);
              }}
              className="mt-1 h-4 w-4 accent-primary"
            />
          </label>

          <FormActions
            onCancel={() => router.push("/author")}
            pending={updateSettings.isPending}
            submitLabel="Save preferences"
          />
        </form>
      </DocsPanel>

      <DocsPanel>
        <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Account Details
            </h2>
            <p className="mt-1 text-xs text-foreground-muted">
              {profile.email ? `Signed in as ${profile.email}` : "Author account"}
              {profile.username ? ` · @${profile.username}` : ""}
            </p>
          </div>
          <Link
            href="/author/profile"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-background-alt"
          >
            Edit Public Profile
          </Link>
        </div>
      </DocsPanel>
    </div>
  );
}

export default function AuthorSettingsClient() {
  const { profile, isLoading, error } = useAuthorProfile();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Studio Preferences
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Configure Author Studio notifications and account details.
        </p>
      </div>

      {isLoading ? (
        <DocsPanel>
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading preferences...
          </div>
        </DocsPanel>
      ) : error || !profile ? (
        <DocsError
          error={error}
          fallback="Unable to load studio preferences."
        />
      ) : (
        <AuthorSettingsForm
          key={`${profile.id}-${profile.updated_at ?? ""}`}
          profile={profile}
        />
      )}
    </div>
  );
}
