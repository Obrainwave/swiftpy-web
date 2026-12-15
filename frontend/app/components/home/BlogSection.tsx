"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Calendar,
  Heart,
  MessageSquare,
  User,
} from "lucide-react";
import BlogImage from "@/app/blog/components/BlogImage";
import { useRecentPublicBlogPosts } from "@/app/blog/hooks/useBlog";
import type { BlogPost } from "@/app/blog/data/posts";

function formatPublishDate(value?: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function BlogCard({ post }: { post: BlogPost }) {
  const dateLabel = formatPublishDate(post.publishedAt ?? post.createdAt);

  return (
    <Link
      href={`/blog/${encodeURIComponent(post.slug)}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="aspect-[16/10] overflow-hidden border-b border-border bg-background-alt">
        <div className="h-full transition-transform duration-300 group-hover:scale-105">
          <BlogImage
            src={post.thumbnail || post.image}
            alt=""
            style={post.coverStyle}
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-5 p-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {post.category}
              </span>
              {post.readingTime && (
                <span className="inline-flex items-center rounded-full border border-border bg-background-alt px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                  {post.readingTime}
                </span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
              {post.title}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-foreground-muted">
              <span className="inline-flex items-center gap-1 text-foreground">
                <User className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                <span className="max-w-[160px] truncate">{post.author.name}</span>
                {post.author.isVerified && (
                  <BadgeCheck
                    className="h-3.5 w-3.5 shrink-0 text-primary"
                    aria-label="Verified author"
                  />
                )}
              </span>
              {dateLabel && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {dateLabel}
                </span>
              )}
            </div>
          </div>

          <p className="line-clamp-3 text-sm leading-relaxed text-foreground-muted">
            {post.excerpt}
          </p>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-foreground-muted">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Heart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {post.likesCount ?? 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {post.commentsCount ?? 0}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-primary">
            <span>Read article</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </div>
    </Link>
  );
}

export function BlogSection() {
  const postsQuery = useRecentPublicBlogPosts(10);
  const posts = postsQuery.data ?? [];

  return (
    <section
      id="latest-blog"
      aria-labelledby="home-blog-heading"
      className="border-t border-border bg-background py-12 transition-colors sm:py-16"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              SwiftPY Engineering Blog
            </p>
            <h2
              id="home-blog-heading"
              className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl"
            >
              Latest Articles &amp; Tutorials
            </h2>
            <p className="max-w-2xl text-sm text-foreground-muted sm:text-base">
              Deep dives, release announcements, and practical guides written by
              SwiftPY authors and core contributors.
            </p>
          </div>

          <Link
            href="/blog"
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
          >
            <span>View all articles</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {postsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-96 animate-pulse rounded-2xl border border-border bg-surface"
              />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center">
            <BookOpen
              className="mx-auto h-7 w-7 text-foreground-muted/70"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-foreground">
              No blog articles published yet.
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Check back soon for tutorials, engineering stories, and updates.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <BlogCard key={post.id ?? post.slug} post={post} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default BlogSection;
