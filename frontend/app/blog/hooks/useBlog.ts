import { useQuery } from "@tanstack/react-query";
import {
  getPublicBlogCategories,
  getPublicBlogPost,
  getPublicBlogPosts,
  getPublicBlogPostsPage,
} from "../api/blog.api";

export function useBlogCategories() {
  return useQuery({
    queryKey: ["public-blog", "categories"],
    queryFn: ({ signal }) => getPublicBlogCategories(signal),
    retry: false,
  });
}

export function useBlogPosts(search = "", category = "") {
  return useQuery({
    queryKey: ["public-blog", "posts", search, category],
    queryFn: ({ signal }) => getPublicBlogPosts({ search, category }, signal),
    retry: false,
  });
}

export function usePaginatedPublicBlogPosts(
  search = "",
  category = "",
  page = 1,
  perPage = 50
) {
  return useQuery({
    queryKey: ["public-blog", "posts", "paginated", search, category, page, perPage],
    queryFn: ({ signal }) =>
      getPublicBlogPostsPage({ search, category, page, perPage }, signal),
    retry: false,
  });
}

export function useBlogPost(slug: string) {
  return useQuery({
    queryKey: ["public-blog", "post", slug],
    queryFn: ({ signal }) => getPublicBlogPost(slug, signal),
    retry: false,
  });
}