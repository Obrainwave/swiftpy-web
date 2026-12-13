"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Crown,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareOff,
  Users,
} from "lucide-react";
import useAuthStore from "@/app/auth/stores/auth.store";
import { getApiErrorMessage } from "@/app/api/error";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { GithubIcon2 } from "@/app/components/utils/Icons";
import { formatMinorCurrency } from "@/lib/money";
import {
  useBlogPost,
  useBlogPosts,
  useReaderSubscriptionMutations,
  useTopBlogCategories,
} from "../hooks/useBlog";
import AuthorSection from "./AuthorSection";
import BlogImage from "./BlogImage";
import PostCard from "./PostCard";
import ShareArticle from "./ShareArticle";
import SidebarPosts from "./SidebarPosts";

export default function BlogPostDetail({ slug }: { slug: string }) {
  const postQuery = useBlogPost(slug);
  const postsQuery = useBlogPosts();
  const topCategoriesQuery = useTopBlogCategories(5);
  const post = postQuery.data;

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [commentText, setCommentText] = useState("");
  const [paywallError, setPaywallError] = useState("");
  const [commentError, setCommentError] = useState("");

  const { subscribeFree, initializePaid, submitComment } =
    useReaderSubscriptionMutations();

  if (postQuery.isLoading) {
    return (
      <p
        role="status"
        className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground-muted"
      >
        Loading article...
      </p>
    );
  }
  if (postQuery.isError) {
    if (isAxiosError(postQuery.error) && postQuery.error.response?.status === 404)
      notFound();
    return (
      <div
        role="alert"
        className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground"
      >
        Could not load this article.{" "}
        <button
          type="button"
          className="text-primary underline"
          onClick={() => postQuery.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }
  if (!post) {
    return (
      <p
        role="alert"
        className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground"
      >
        Article data is unavailable.
      </p>
    );
  }

  const blogPosts = postsQuery.data ?? [];
  const relatedPosts = blogPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.category === post.category) -
        Number(a.category === post.category),
    )
    .slice(0, 3);
  const postIndex = blogPosts.findIndex(
    (candidate) => candidate.slug === post.slug,
  );
  const previousPost = blogPosts[postIndex - 1];
  const nextPost = blogPosts[postIndex + 1];
  const categories = (topCategoriesQuery.data ?? []).slice(0, 5);
  const postTags = post.tags;
  const tags = Array.from(
    new Set([...postTags, ...blogPosts.flatMap((item) => item.tags)]),
  );
  const otherPosts = blogPosts.filter(
    (candidate) => candidate.slug !== post.slug,
  );
  const recentPosts = [...otherPosts]
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 4);

  const returnPath = `/blog/${encodeURIComponent(post.slug)}`;
  const loginHref = `/auth/login?returnTo=${encodeURIComponent(returnPath)}`;
  const monthlyPrice = formatMinorCurrency(
    post.subscriptionOffer?.monthly_price_minor ?? 500000,
    post.subscriptionOffer?.currency ?? "NGN",
  );
  const authorUserId = post.author.id;
  const paidAvailable = Boolean(
    post.subscriptionOffer?.paid_subscriptions_enabled &&
    post.subscriptionOffer?.is_paid_subscriptions_active,
  );

  const handleSubscribeFree = async () => {
    if (!authorUserId) return;
    setPaywallError("");
    try {
      await subscribeFree.mutateAsync(authorUserId);
    } catch (err) {
      setPaywallError(
        getApiErrorMessage(err, "Unable to subscribe right now."),
      );
    }
  };

  const handleSubscribePaid = async () => {
    if (!authorUserId) return;
    setPaywallError("");
    try {
      const res = await initializePaid.mutateAsync({
        authorUserId,
        returnTo: returnPath,
      });
      if (res.authorization_url && typeof window !== "undefined") {
        window.location.assign(res.authorization_url);
      }
    } catch (err) {
      setPaywallError(
        getApiErrorMessage(err, "Unable to start Paystack checkout."),
      );
    }
  };

  const handleCommentSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setCommentError("");
    const trimmed = commentText.trim();
    if (trimmed.length < 2) {
      setCommentError("Please enter at least 2 characters.");
      return;
    }
    try {
      await submitComment.mutateAsync({
        slug: post.slug,
        comment: trimmed,
      });
      setCommentText("");
    } catch (err) {
      setCommentError(
        getApiErrorMessage(err, "Unable to submit your comment."),
      );
    }
  };

  const visibility = post.visibility ?? "everyone";
  const commentPolicy = post.commentPolicy ?? "everyone";
  const comments = post.comments ?? [];

  return (
    <div className="w-full bg-background">
      <title>{`${post.title} — SwiftPY Blog`}</title>
      <div className="mx-auto max-w-7xl px-4 pt-4 pb-10 sm:px-6 lg:px-8">
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-foreground-muted transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          All articles
        </Link>
        <div className="mt-4 grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-16">
          <div className="min-w-0">
            <header>
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                  {post.category}
                </p>
                {visibility === "paid_subscribers" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    <Crown className="h-3 w-3" />
                    Paid subscribers
                  </span>
                )}
                {visibility === "subscribers" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background-alt px-2.5 py-1 text-xs font-semibold text-foreground-muted">
                    <Users className="h-3 w-3" />
                    Subscribers only
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                {post.title}
              </h1>
              {post.subtitle && (
                <p className="mt-2 max-w-2xl text-lg font-medium text-foreground/85 sm:text-xl">
                  {post.subtitle}
                </p>
              )}
              {post.excerpt && post.excerpt !== post.subtitle && (
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-foreground-muted">
                  {post.excerpt}
                </p>
              )}
              <p className="mt-4 flex flex-row items-center gap-2 text-xs font-medium text-foreground-muted">
                <span className="font-semibold text-foreground">
                  {post.author.name}
                </span>
                {post.readingTime && (
                  <>
                    <span className="text-foreground-muted"> • </span>
                    <span className="text-foreground-muted">
                      {post.readingTime}
                    </span>
                  </>
                )}
              </p>
            </header>

            <div className="mt-7 aspect-[16/9] overflow-hidden rounded-xl border border-border">
              <BlogImage
                src={post.image || post.thumbnail}
                alt=""
                style={post.coverStyle}
                featured
              />
            </div>

            <div className="py-8 text-base leading-relaxed text-foreground sm:py-10">
              {post.isLocked ? (
                <section
                  aria-label="Subscription required"
                  className="rounded-2xl border border-border bg-background-alt p-6 text-center sm:p-10"
                >
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    {post.requiredTier === "paid" ? (
                      <Crown className="h-6 w-6" />
                    ) : (
                      <Lock className="h-6 w-6" />
                    )}
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-foreground">
                    {post.requiredTier === "paid"
                      ? "This post is for paid subscribers only"
                      : "This post is for subscribers only"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-foreground-muted">
                    {post.requiredTier === "paid"
                      ? `Subscribe to ${post.author.name} for ${monthlyPrice}/month to unlock the full article and all paid posts.`
                      : `Subscribe to ${post.author.name} for free to read the full article.`}
                  </p>

                  {paywallError && (
                    <p
                      role="alert"
                      className="mx-auto mt-3 max-w-md rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
                    >
                      {paywallError}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {!isAuthenticated ? (
                      <>
                        <GradientButton size="md" rounded="md" href={loginHref}>
                          Sign in to unlock
                        </GradientButton>
                        <Link
                          href={`/auth/register?returnTo=${encodeURIComponent(returnPath)}`}
                          className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/40"
                        >
                          Create free account
                        </Link>
                      </>
                    ) : post.requiredTier === "paid" ? (
                      paidAvailable && authorUserId ? (
                        <GradientButton
                          type="button"
                          size="md"
                          rounded="md"
                          disabled={initializePaid.isPending}
                          onClick={() => void handleSubscribePaid()}
                        >
                          {initializePaid.isPending ? (
                            <span className="inline-flex items-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Opening Paystack...
                            </span>
                          ) : (
                            `Subscribe for ${monthlyPrice}/mo`
                          )}
                        </GradientButton>
                      ) : (
                        <p className="text-xs font-medium text-foreground-muted">
                          Paid subscriptions are currently unavailable for checkout.
                        </p>
                      )
                    ) : (
                      authorUserId && (
                        <>
                          <GradientButton
                            type="button"
                            size="md"
                            rounded="md"
                            disabled={subscribeFree.isPending}
                            onClick={() => void handleSubscribeFree()}
                          >
                            {subscribeFree.isPending ? (
                              <span className="inline-flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Subscribing...
                              </span>
                            ) : (
                              "Subscribe for free"
                            )}
                          </GradientButton>
                          {paidAvailable && (
                            <button
                              type="button"
                              disabled={initializePaid.isPending}
                              onClick={() => void handleSubscribePaid()}
                              className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/40"
                            >
                              Or support paid ({monthlyPrice}/mo)
                            </button>
                          )}
                        </>
                      )
                    )}
                  </div>
                </section>
              ) : (
                <PublishedRichContent
                  markdown={post.content}
                  keyPrefix="blog-post"
                  withHeadingIds
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-foreground-muted">
                <span className="font-semibold text-foreground">Topic:</span>
                {post.categorySlug ? (
                  <Link
                    href={`/blog?category=${encodeURIComponent(post.categorySlug)}`}
                    className="rounded-full bg-background-alt px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:text-primary"
                  >
                    {post.category}
                  </Link>
                ) : (
                  <span className="rounded-full bg-background-alt px-3 py-1 text-xs font-semibold">
                    {post.category}
                  </span>
                )}
                {postTags.length > 0 && (
                  <>
                    <span className="ml-2 font-semibold text-foreground">
                      Tags:
                    </span>
                    {postTags.map((tagName) => (
                      <span
                        key={tagName}
                        className="rounded-full border border-secondary/25 bg-secondary/10 px-2.5 py-0.5 text-xs font-medium text-secondary"
                      >
                        {tagName}
                      </span>
                    ))}
                  </>
                )}
              </div>
              <ShareArticle />
            </div>

            <AuthorSection
              author={post.author}
              postSlug={post.slug}
              viewerSubscription={post.viewerSubscription}
              subscriptionOffer={post.subscriptionOffer}
            />

            <section aria-labelledby="comments-heading" className="mt-10">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <h2
                  id="comments-heading"
                  className="text-xl font-bold tracking-tight text-foreground"
                >
                  Comments ({comments.length || post.commentsCount || 0})
                </h2>
              </div>

              {commentPolicy === "none" ? (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background-alt px-4 py-4 text-sm text-foreground-muted">
                  <MessageSquareOff className="h-4 w-4 shrink-0" />
                  <span>Comments have been turned off for this post.</span>
                </div>
              ) : (
                <>
                  {comments.length > 0 ? (
                    <ul className="mt-5 space-y-3">
                      {comments.map((item) => {
                        const authorLabel =
                          item.user?.name || "SwiftPY Reader";
                        return (
                          <li
                            key={item.id}
                            className="rounded-xl border border-border bg-surface p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground">
                                {authorLabel}
                              </span>
                              <span className="text-xs text-foreground-muted">
                                {new Date(
                                  item.created_at,
                                ).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">
                              {item.comment}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    !post.isLocked && (
                      <p className="mt-3 text-sm text-foreground-muted">
                        No comments yet. Be the first to share your thoughts.
                      </p>
                    )
                  )}

                  {post.isLocked ? null : !isAuthenticated ? (
                    <div className="mt-5 rounded-xl border border-border bg-background-alt px-4 py-4 text-sm text-foreground-muted">
                      <Link
                        href={loginHref}
                        className="font-semibold text-primary hover:underline"
                      >
                        Sign in
                      </Link>{" "}
                      {commentPolicy === "subscribers"
                        ? "and subscribe to this author to join the discussion."
                        : "to leave a comment."}
                    </div>
                  ) : commentPolicy === "subscribers" && !post.canComment ? (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background-alt px-4 py-4 text-sm">
                      <span className="text-foreground-muted">
                        Only subscribers to {post.author.name} can comment on this post.
                      </span>
                      {authorUserId && (
                        <button
                          type="button"
                          disabled={subscribeFree.isPending}
                          onClick={() => void handleSubscribeFree()}
                          className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
                        >
                          {subscribeFree.isPending
                            ? "Subscribing..."
                            : "Subscribe Free"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={handleCommentSubmit}
                      className="mt-5 space-y-3 rounded-xl border border-border bg-background-alt/60 p-4"
                    >
                      {commentError && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-red-600 dark:text-red-400"
                        >
                          {commentError}
                        </p>
                      )}
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-foreground">
                          Write a comment
                        </span>
                        <textarea
                          rows={4}
                          required
                          maxLength={2000}
                          value={commentText}
                          onChange={(event) =>
                            setCommentText(event.target.value)
                          }
                          placeholder="Share your thoughts..."
                          className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary"
                        />
                      </label>
                      <GradientButton
                        type="submit"
                        size="sm"
                        rounded="md"
                        disabled={submitComment.isPending}
                      >
                        {submitComment.isPending ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Posting...
                          </span>
                        ) : (
                          "Post comment"
                        )}
                      </GradientButton>
                    </form>
                  )}
                </>
              )}
            </section>

            {(previousPost || nextPost) && (
              <nav
                aria-label="Adjacent posts"
                className="mt-10 grid gap-3 sm:grid-cols-2"
              >
                {previousPost ? (
                  <Link
                    href={`/blog/${encodeURIComponent(previousPost.slug)}`}
                    className="group flex min-h-28 flex-col justify-center rounded-xl border border-border bg-background-alt p-5 transition-colors hover:border-primary/40"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Previous post
                    </span>
                    <span className="mt-2 text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                      {previousPost.title}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block" />
                )}
                {nextPost && (
                  <Link
                    href={`/blog/${encodeURIComponent(nextPost.slug)}`}
                    className="group flex min-h-28 flex-col items-end justify-center rounded-xl bg-primary p-5 text-right text-white transition-colors hover:bg-primary/90"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-white/80">
                      Next post
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="mt-2 text-sm font-bold">
                      {nextPost.title}
                    </span>
                  </Link>
                )}
              </nav>
            )}

            <section
              aria-labelledby="more-heading"
              className="mt-12 border-t border-border pt-8"
            >
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                    Keep reading
                  </p>
                  <h2
                    id="more-heading"
                    className="mt-2 text-2xl font-bold tracking-tight text-foreground"
                  >
                    Related posts
                  </h2>
                </div>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary/80"
                >
                  View all articles
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
                {relatedPosts.map((related) => (
                  <PostCard key={related.slug} post={related} />
                ))}
              </div>
            </section>
          </div>

          <aside
            aria-label="Explore the blog"
            className="space-y-10 border-t border-border pt-8 lg:border-t-0 lg:pt-1"
          >
            <section aria-labelledby="explore-heading">
              <h2
                id="explore-heading"
                className="border-b border-border pb-3 text-base font-bold text-foreground"
              >
                Explore SwiftPY
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <a
                  href="https://github.com/obrainwave/swiftpy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <GithubIcon2 className="h-4 w-4 text-primary" />
                  GitHub
                </a>
                <Link
                  href="/docs"
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <BookOpen className="h-4 w-4 text-secondary" />
                  Docs
                </Link>
              </div>
            </section>

            <section aria-labelledby="categories-heading">
              <h2
                id="categories-heading"
                className="border-b border-border pb-3 text-base font-bold text-foreground"
              >
                Categories
              </h2>
              {categories.length === 0 ? (
                <p className="mt-4 text-xs text-foreground-muted">
                  No categories available.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {categories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/blog?category=${encodeURIComponent(category.slug)}`}
                        className="group relative flex h-16 items-center justify-between overflow-hidden rounded-lg border border-border px-3 transition hover:border-primary/40"
                      >
                        <div className="absolute inset-0">
                          <BlogImage src={category.image} alt="" compact />
                        </div>
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-foreground/30 transition-colors group-hover:bg-foreground/40"
                        />
                        <span className="relative rounded-md bg-surface px-3 py-1.5 text-xs font-bold text-foreground shadow-sm">
                          {category.name}
                        </span>
                        {typeof category.posts_count === "number" && (
                          <span className="relative rounded-full bg-surface/95 px-2.5 py-0.5 text-[11px] font-semibold text-foreground-muted shadow-sm">
                            {category.posts_count}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {(postsQuery.isError || topCategoriesQuery.isError) && (
              <p role="alert" className="text-sm text-primary">
                Some blog navigation could not be loaded.
              </p>
            )}
            <SidebarPosts popular={[]} recent={recentPosts} />

            <section aria-labelledby="tags-heading">
              <h2
                id="tags-heading"
                className="border-b border-border pb-3 text-base font-bold text-foreground"
              >
                Tag cloud
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground-muted"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
