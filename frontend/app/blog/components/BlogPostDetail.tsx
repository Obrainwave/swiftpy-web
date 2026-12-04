"use client";

import { useMemo } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAxiosError } from "axios";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/app/components/utils/Button";
import { GithubIcon2 } from "@/app/components/utils/Icons";
import { Input } from "@/app/components/form/Input";
import { markdownToHtml } from "@/lib/editor/markdown";
import { useBlogCategories, useBlogPost, useBlogPosts } from "../hooks/useBlog";
import AuthorSection from "./AuthorSection";
import BlogImage from "./BlogImage";
import PostCard from "./PostCard";
import ShareArticle from "./ShareArticle";
import SidebarPosts from "./SidebarPosts";

export default function BlogPostDetail({ slug }: { slug: string }) {
  const postQuery = useBlogPost(slug);
  const postsQuery = useBlogPosts();
  const categoriesQuery = useBlogCategories();
  const post = postQuery.data;
  const content = useMemo(() => markdownToHtml(post?.content ?? ""), [post?.content]);

  if (postQuery.isLoading) {
    return <p role="status" className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground-muted">Loading article...</p>;
  }
  if (postQuery.isError) {
    if (isAxiosError(postQuery.error) && postQuery.error.response?.status === 404) notFound();
    return (
      <div role="alert" className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground">
        Could not load this article. <button type="button" className="text-primary underline" onClick={() => postQuery.refetch()}>Try again</button>
      </div>
    );
  }
  if (!post) {
    return <p role="alert" className="mx-auto max-w-7xl px-4 py-10 text-sm text-foreground">Article data is unavailable.</p>;
  }

  const blogPosts = postsQuery.data ?? [];

  const relatedPosts = blogPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .sort((a, b) => Number(b.category === post.category) - Number(a.category === post.category))
    .slice(0, 3);
  const postIndex = blogPosts.findIndex((candidate) => candidate.slug === post.slug);
  const previousPost = blogPosts[postIndex - 1];
  const nextPost = blogPosts[postIndex + 1];
  const categories = categoriesQuery.data ?? [];
  const tags = Array.from(new Set(blogPosts.flatMap((item) => item.tags)));
  const otherPosts = blogPosts.filter((candidate) => candidate.slug !== post.slug);
  const recentPosts = [...otherPosts]
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 4);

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
              <p className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                {post.category}
              </p>
              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                {post.title}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-foreground-muted sm:text-lg">
                {post.excerpt}
              </p>
              <p className="flex flex-row items-center mt-4 text-xs font-medium text-foreground-muted gap-2">
                <span className="font-semibold text-foreground">{post.author.name}</span>
                {post.readingTime && (
                  <>
                    <span className="text-foreground-muted"> • </span>
                    <span className="text-foreground-muted">{post.readingTime}</span>
                  </>
                )}
              </p>
            </header>

            <div className="mt-7 aspect-[16/9] overflow-hidden rounded-xl border border-border">
              <BlogImage src={post.image || post.thumbnail} alt="" style={post.coverStyle} featured />
            </div>

            <div className="py-8 text-base leading-relaxed text-foreground sm:py-10">
              <article className="published-content max-w-none" dangerouslySetInnerHTML={{ __html: content }} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
              <div className="flex items-center gap-2 text-sm text-foreground-muted">
                <span className="font-semibold text-foreground">Topic:</span>
                <span className="rounded-full bg-background-alt px-3 py-1 text-xs font-semibold">
                  {post.category}
                </span>
              </div>
              <ShareArticle />
            </div>

            <AuthorSection author={post.author} />

            <section aria-labelledby="comments-heading" className="mt-10">
              <h2 id="comments-heading" className="text-xl font-bold tracking-tight text-foreground">
                Leave a comment
              </h2>
              <p className="mt-2 text-sm text-foreground-muted">
                Commenting will be available soon.
              </p>
              <fieldset disabled className="mt-5 space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">Comment</span>
                  <textarea
                    rows={5}
                    placeholder="Share your thoughts..."
                    className="w-full rounded-md border border-border bg-background-alt px-3.5 py-2.5 text-sm text-foreground placeholder:text-foreground-muted disabled:cursor-not-allowed"
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Name" placeholder="Your name" />
                  <Input label="Email" type="email" placeholder="Your email" />
                </div>
                <Button type="button" disabled size="sm">
                  Post comment
                </Button>
              </fieldset>
            </section>

            {(previousPost || nextPost) && (
              <nav aria-label="Adjacent posts" className="mt-10 grid gap-3 sm:grid-cols-2">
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
                ) : <div className="hidden sm:block" />}
                {nextPost && (
                  <Link
                    href={`/blog/${encodeURIComponent(nextPost.slug)}`}
                    className="group flex min-h-28 flex-col items-end justify-center rounded-xl bg-primary p-5 text-right text-white transition-colors hover:bg-primary/90"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-white/80">
                      Next post
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="mt-2 text-sm font-bold">{nextPost.title}</span>
                  </Link>
                )}
              </nav>
            )}

            <section aria-labelledby="more-heading" className="mt-12 border-t border-border pt-8">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                    Keep reading
                  </p>
                  <h2 id="more-heading" className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                    Related posts
                  </h2>
                </div>
                <Link href="/blog" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary/80">
                  View all articles
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
                {relatedPosts.map((related) => <PostCard key={related.slug} post={related} />)}
              </div>
            </section>
          </div>

          <aside aria-label="Explore the blog" className="space-y-10 border-t border-border pt-8 lg:border-t-0 lg:pt-1">
            <section aria-labelledby="explore-heading">
              <h2 id="explore-heading" className="border-b border-border pb-3 text-base font-bold text-foreground">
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
              <h2 id="categories-heading" className="border-b border-border pb-3 text-base font-bold text-foreground">
                Categories
              </h2>
              <ul className="mt-4 space-y-2">
                {categories.map((category) => (
                  <li
                    key={category.id}
                    className="relative flex h-16 items-center justify-center overflow-hidden rounded-lg border border-border"
                  >
                    <div className="absolute inset-0">
                      <BlogImage src={category.image} alt="" compact />
                    </div>
                    <div aria-hidden="true" className="absolute inset-0 bg-foreground/30" />
                    <span className="relative rounded-md bg-surface px-3 py-1.5 text-xs font-bold text-foreground shadow-sm">
                      {category.name}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {(postsQuery.isError || categoriesQuery.isError) && (
              <p role="alert" className="text-sm text-primary">
                Some blog navigation could not be loaded.
              </p>
            )}
            <SidebarPosts popular={[]} recent={recentPosts} />

            <section aria-labelledby="tags-heading">
              <h2 id="tags-heading" className="border-b border-border pb-3 text-base font-bold text-foreground">
                Tag cloud
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li key={tag} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground-muted">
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
