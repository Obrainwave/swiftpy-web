"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, PenLine, Search } from "lucide-react";
import useAuthStore from "@/app/auth/stores/auth.store";
import { Button } from "@/app/components/utils/Button";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { Input } from "@/app/components/form/Input";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { buildBlogCategorySelectOptions } from "@/lib/blog/category-options";
import { normalizePaginatedResponse } from "@/lib/api/pagination";
import { useBlogCategories, usePaginatedPublicBlogPosts } from "../hooks/useBlog";
import PostCard from "./PostCard";
import BlogImage from "./BlogImage";

export default function BlogListing() {
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const writeHref = user?.is_author
    ? "/author/posts/create"
    : user?.is_admin
      ? "/admin/blog/posts/create"
      : null;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [page, setPage] = useState(1);
  const categoriesQuery = useBlogCategories();
  const postsQuery = usePaginatedPublicBlogPosts(search.trim(), category, page, 50);
  const categoryOptions = useMemo(
    () =>
      buildBlogCategorySelectOptions(categoriesQuery.data ?? [], {
        valueBy: "slug",
        maxLevels: 3,
      }),
    [categoriesQuery.data]
  );
  const filtering = Boolean(search.trim() || category);
  const pagination = normalizePaginatedResponse(postsQuery.data ?? [], 50);
  const allPosts = pagination.data;
  const featured = page === 1 && !filtering ? allPosts[0] : undefined;
  const posts = featured ? allPosts.slice(1) : allPosts;

  return (
    <div className="w-full bg-background">
      <div className="mx-auto max-w-7xl px-4 pt-3 pb-10 sm:px-6 lg:px-8">
        <h1 className="sr-only">SwiftPY blog</h1>
        <div className="mb-4 flex justify-end gap-2">
          {user?.is_author && (
            <Button variant="outline" href="/author">
              Author Studio
            </Button>
          )}
          {writeHref ? (
            <Button href={writeHref} leftIcon={<PenLine className="h-4 w-4" />}>
              Write a post
            </Button>
          ) : (
            <Button
              type="button"
              disabled
              title="Author access required to publish"
              leftIcon={<PenLine className="h-4 w-4" />}
            >
              Post to blog
            </Button>
          )}
        </div>

        {featured && (
          <section aria-labelledby="featured-heading" className="border-y border-border py-5 sm:py-6">
            <div className="grid items-stretch gap-6 md:grid-cols-5 md:gap-10">
              <div className="flex flex-col items-start justify-between gap-6 py-1 md:col-span-2 md:py-3">
                <div>
                  <p id="featured-heading" className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                    Selected story
                  </p>
                  <h2 className="mt-4 max-w-md text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                    <Link href={`/blog/${encodeURIComponent(featured.slug)}`} className="transition-colors hover:text-primary">
                      {featured.title}
                    </Link>
                  </h2>
                  <p className="mt-4 max-w-md text-sm leading-relaxed text-foreground-muted sm:text-base">
                    {featured.excerpt}
                  </p>
                </div>
                <div className="w-full max-w-xs">
                  <p className="mb-4 text-xs font-medium text-foreground-muted">
                    {featured.category}
                  </p>
                  <Link
                    href={`/blog/${encodeURIComponent(featured.slug)}`}
                    className="group flex items-center justify-between border-b border-foreground/30 pb-3 text-sm font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    Read the story
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
              <Link
                href={`/blog/${encodeURIComponent(featured.slug)}`}
                aria-label={`Read ${featured.title}`}
                className="group block aspect-[16/10] overflow-hidden rounded-2xl border border-border md:col-span-3 md:aspect-auto md:h-[310px] lg:h-[340px] xl:h-[400px]"
              >
                <div className="h-full transition-transform duration-300 group-hover:scale-105">
                  <BlogImage src={featured.image || featured.thumbnail} alt="" style={featured.coverStyle} featured />
                </div>
              </Link>
            </div>
          </section>
        )}

        <section aria-labelledby="latest-heading" className="pt-10 sm:pt-12">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                Articles
              </p>
              <h2 id="latest-heading" className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                Explore articles
              </h2>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Input
                type="search"
                aria-label="Search posts"
                placeholder="Search posts..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                containerClassName="sm:w-56"
              />
              <SearchableGroupedSelect
                id="public-blog-category-filter"
                ariaLabel="Filter by category"
                options={categoryOptions}
                emptyOption={{ value: "", label: "All categories" }}
                value={category}
                onChange={(nextValue) => {
                  setCategory(nextValue);
                  setPage(1);
                }}
                placeholder="All categories"
                searchPlaceholder="Search category..."
                emptyMessage="No matching categories."
                disabled={categoriesQuery.isLoading || categoriesQuery.isError}
                className="w-full sm:w-52"
              />
            </div>
          </div>
          {categoriesQuery.isError && (
            <p role="alert" className="mb-4 text-sm text-primary">
              Could not load categories. <button type="button" className="underline" onClick={() => categoriesQuery.refetch()}>Try again</button>
            </p>
          )}
          {postsQuery.isLoading ? (
            <p role="status" className="text-sm text-foreground-muted">Loading articles...</p>
          ) : postsQuery.isError ? (
            <p role="alert" className="rounded-xl border border-border bg-background-alt p-6 text-sm text-foreground">
              Could not load articles. <button type="button" className="text-primary underline" onClick={() => postsQuery.refetch()}>Try again</button>
            </p>
          ) : posts.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {posts.map((post) => (
                <PostCard key={post.slug} post={post} />
              ))}
            </div>
          ) : !featured ? (
            <p className="rounded-xl border border-border bg-background-alt p-6 text-sm text-foreground-muted">
              {filtering ? "No articles match your search and category." : "No articles are available yet. Check back soon."}
            </p>
          ) : null}
          <PaginationBar
            currentPage={pagination.current_page}
            lastPage={pagination.last_page}
            total={pagination.total}
            from={pagination.from}
            to={pagination.to}
            onPageChange={setPage}
            disabled={postsQuery.isFetching}
            hideWhenSinglePage
            itemLabel="articles"
            className="mt-8 px-0 pt-6"
          />
        </section>
      </div>
    </div>
  );
}