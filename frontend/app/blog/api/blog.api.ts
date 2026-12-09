import apiClient from "@/app/api/api-client";
import {
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "@/lib/api/pagination";
import type { BlogPost } from "../data/posts";
import type {
  BlogApiResponse,
  BlogCategory,
  PaginatedBlogCategories,
  PaginatedPosts,
  PublicPostDto,
} from "../types/blog.type";

function toPost(dto: PublicPostDto): BlogPost {
  return {
    slug: dto.slug,
    title: dto.title,
    excerpt: dto.excerpt,
    category: dto.category.name,
    categorySlug: dto.category.slug,
    tags: dto.tags ? dto.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : [],
    readingTime: dto.read_time ?? "",
    coverStyle: "routing",
    content: dto.content ?? "",
    author: { name: dto.author.name || "Unknown author" },
    thumbnail: dto.thumbnail,
    image: dto.image,
    createdAt: dto.created_at,
  };
}

export async function getPublicBlogCategoriesPage(
  params: { page?: number; perPage?: number } = {},
  signal?: AbortSignal
): Promise<PaginatedBlogCategories> {
  const perPage = params.perPage ?? 50;
  const { data } = await apiClient.get<
    BlogApiResponse<PaginatedBlogCategories | BlogCategory[]>
  >("/api/blog/categories", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
    },
    signal,
  });
  if (!data.status || !data.data) throw new Error("Invalid blog categories response.");
  const normalized = normalizePaginatedResponse(data.data, perPage);
  if (!Array.isArray(normalized.data)) {
    throw new Error("Invalid blog categories response.");
  }
  return normalized;
}

export async function getPublicBlogCategories(
  signal?: AbortSignal
): Promise<BlogCategory[]> {
  return fetchAllPaginatedPages(
    (page) => getPublicBlogCategoriesPage({ page, perPage: 50 }, signal),
    50
  );
}

export async function getPublicBlogPostsPage(
  filters: { search?: string; category?: string; page?: number; perPage?: number } = {},
  signal?: AbortSignal
): Promise<PaginatedResponse<BlogPost>> {
  const perPage = filters.perPage ?? 50;
  const { data } = await apiClient.get<BlogApiResponse<PaginatedPosts | PublicPostDto[]>>(
    "/api/blog/posts",
    {
      params: {
        search: filters.search ?? "",
        category: filters.category ?? "",
        page: filters.page ?? 1,
        per_page: perPage,
      },
      signal,
    }
  );
  if (!data.status || !data.data) throw new Error("Invalid blog posts response.");
  const normalized = normalizePaginatedResponse(data.data, perPage);
  if (!Array.isArray(normalized.data)) {
    throw new Error("Invalid blog posts response.");
  }
  return {
    ...normalized,
    data: normalized.data.map(toPost),
  };
}

export async function getPublicBlogPosts(
  filters: { search?: string; category?: string } = {},
  signal?: AbortSignal
): Promise<BlogPost[]> {
  const result = await getPublicBlogPostsPage(filters, signal);
  return result.data;
}

export async function getPublicBlogPost(slug: string, signal?: AbortSignal): Promise<BlogPost> {
  const { data } = await apiClient.get<BlogApiResponse<PublicPostDto>>(
    `/api/blog/posts/${encodeURIComponent(slug)}`,
    { signal }
  );
  if (!data.status || !data.data || typeof data.data.content !== "string") {
    throw new Error("Invalid blog post response.");
  }
  return toPost(data.data);
}