"use client";

import BlogPostForm from "../../components/BlogPostForm";
import { DocsError } from "../../../components/BlogUi";
import { useBlogPost } from "../../../hooks/useBlog";

export default function EditPostClient({ id }: { id: number }) {
  const { data: post, isLoading, error } = useBlogPost(id);

  if (isLoading) {
    return (
      <p
        role="status"
        className="py-12 text-center text-sm text-foreground-muted"
      >
        Loading post...
      </p>
    );
  }

  if (error || !post) {
    return <DocsError error={error} message="Could not load this post." />;
  }

  return <BlogPostForm key={post.id} mode="edit" initialPost={post} />;
}
