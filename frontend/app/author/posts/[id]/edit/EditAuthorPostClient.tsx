"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DocsError, DocsPanel } from "../../../components/AuthorUi";
import { useAuthorPost } from "../../../hooks/useAuthorDashboard";
import { AuthorWriterClient } from "../../components/AuthorWriterClient";

export default function EditAuthorPostClient({ id }: { id: number }) {
  const { data: post, isLoading, error } = useAuthorPost(id);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <DocsPanel>
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading article...
          </div>
        </DocsPanel>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Link
          href="/author"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Author Studio
        </Link>
        <DocsError error={error} fallback="Post not found." />
      </div>
    );
  }

  return <AuthorWriterClient key={post.id} mode="edit" initialPost={post} />;
}
