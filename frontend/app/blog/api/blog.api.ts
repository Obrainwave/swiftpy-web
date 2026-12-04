import apiClient from "@/app/api/api-client";
import type { BlogPost } from "../data/posts";
import type { BlogApiResponse, BlogCategory, PaginatedPosts, PublicPostDto } from "../types/blog.type";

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

export async function getPublicBlogCategories(signal?: AbortSignal): Promise<BlogCategory[]> {
  const { data } = await apiClient.get<BlogApiResponse<BlogCategory[]>>("/api/blog/categories", { signal });
  if (!data.status || !Array.isArray(data.data)) throw new Error("Invalid blog categories response.");
  return data.data;
}

export async function getPublicBlogPosts(
  filters: { search?: string; category?: string } = {},
  signal?: AbortSignal
): Promise<BlogPost[]> {
  const { data } = await apiClient.get<BlogApiResponse<PaginatedPosts>>("/api/blog/posts", {
    params: filters,
    signal,
  });
  if (!data.status || !data.data || !Array.isArray(data.data.data)) throw new Error("Invalid blog posts response.");
  return data.data.data.map(toPost);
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