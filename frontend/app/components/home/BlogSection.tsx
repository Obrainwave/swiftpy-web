"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Calendar,
  Clock,
  Heart,
  MessageSquare,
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

function RecentPostCard({ post }: { post: BlogPost }) {
  const dateLabel = formatPublishDate(post.publishedAt ?? post.createdAt);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-primary/40">
      <Link
        href={`/blog/${encodeURIComponent(post.slug)}`}
        className="flex h-full flex-col"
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

        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground-muted">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {post.category}
              </span>
              {post.readingTime && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {post.readingTime}
                </span>
              )}
              {dateLabel && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  {dateLabel}
                </span>
              )}
            </div>

            <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
              {post.title}
            </h3>

            <p className="line-clamp-2 text-sm leading-relaxed text-foreground-muted">
              {post.excerpt}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-foreground-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="truncate max-w-[140px]">{post.author.name}</span>
              {post.author.isVerified && (
                <BadgeCheck
                  className="h-3.5 w-3.5 shrink-0 text-primary"
                  aria-label="Verified author"
                />
              )}
            </span>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Heart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {post.likesCount ?? 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                {post.commentsCount ?? 0}
              </span>
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}

export function BlogSection() {
  const postsQuery = useRecentPublicBlogPosts(10);
  const posts = postsQuery.data ?? [];
  const leadPost = posts[0];
  const gridPosts = leadPost ? posts.slice(1) : [];

  return (
    <section
      id="latest-blog"
      aria-labelledby="home-blog-heading"
      className="border-t border-border bg-background py-12 transition-colors sm:py-16"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
                className="h-72 animate-pulse rounded-2xl border border-border bg-surface"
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
          <div className="space-y-6">
            {leadPost && (
              <article className="group overflow-hidden rounded-2xl border border-border bg-surface transition-colors hover:border-primary/40">
                <Link
                  href={`/blog/${encodeURIComponent(leadPost.slug)}`}
                  className="grid items-stretch lg:grid-cols-5"
                >
                  <div className="aspect-[16/10] overflow-hidden border-b border-border bg-background-alt lg:col-span-2 lg:aspect-auto lg:min-h-[260px] lg:border-r lg:border-b-0">
                    <div className="h-full transition-transform duration-300 group-hover:scale-105">
                      <BlogImage
                        src={leadPost.image || leadPost.thumbnail}
                        alt=""
                        style={leadPost.coverStyle}
                        featured
                      />
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-5 p-6 lg:col-span-3 lg:p-8">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground-muted">
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
                          {leadPost.category}
                        </span>
                        {leadPost.readingTime && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {leadPost.readingTime}
                          </span>
                        )}
                        {formatPublishDate(
                          leadPost.publishedAt ?? leadPost.createdAt,
                        ) && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatPublishDate(
                              leadPost.publishedAt ?? leadPost.createdAt,
                            )}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xl font-extrabold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                        {leadPost.title}
                      </h3>

                      <p className="line-clamp-3 text-sm leading-relaxed text-foreground-muted sm:text-base">
                        {leadPost.excerpt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4 text-xs text-foreground-muted">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          {leadPost.author.name}
                          {leadPost.author.isVerified && (
                            <BadgeCheck
                              className="h-4 w-4 text-primary"
                              aria-label="Verified author"
                            />
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {leadPost.likesCount ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          {leadPost.commentsCount ?? 0}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                        Read article
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            )}

            {gridPosts.length > 0 && (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {gridPosts.map((post) => (
                  <RecentPostCard key={post.slug} post={post} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default BlogSection;
