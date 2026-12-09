import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBlogCategoryApi,
  createBlogPostApi,
  deleteBlogCategoryApi,
  deleteBlogCommentApi,
  deleteBlogPostApi,
  getBlogAuthorsApi,
  getBlogCategoriesApi,
  getBlogCategoriesPageApi,
  getBlogCommentsApi,
  getBlogPostApi,
  getBlogPostViewsApi,
  getBlogPostsApi,
  getBlogPostsPageApi,
  updateBlogCategoryApi,
  updateBlogCommentApi,
  updateBlogPostApi,
} from "../api/blog.api";
import { normalizePaginatedResponse } from "@/lib/api/pagination";

const BLOG_QUERY_KEY = ["admin-blog"];

function useRefreshBlog() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: BLOG_QUERY_KEY });
}

export function useBlogAuthors() {
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "authors"],
    queryFn: getBlogAuthorsApi,
  });
  return { ...query, authors: query.data ?? [] };
}

export function useBlogCategories() {
  const refresh = useRefreshBlog();
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "categories"],
    queryFn: getBlogCategoriesApi,
  });
  return {
    ...query,
    categories: query.data ?? [],
    createCategory: useMutation({ mutationFn: createBlogCategoryApi, onSuccess: refresh }),
    updateCategory: useMutation({ mutationFn: updateBlogCategoryApi, onSuccess: refresh }),
    deleteCategory: useMutation({ mutationFn: deleteBlogCategoryApi, onSuccess: refresh }),
  };
}

export function usePaginatedBlogCategories(
  params: { page?: number; perPage?: number; search?: string } = {}
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "categories", "page", page, perPage, search],
    queryFn: () => getBlogCategoriesPageApi({ page, perPage, search }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  return {
    ...query,
    categories: pagination.data,
    pagination,
  };
}

export function useBlogPosts() {
  const refresh = useRefreshBlog();
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "posts"],
    queryFn: getBlogPostsApi,
  });
  return {
    ...query,
    posts: query.data ?? [],
    createPost: useMutation({ mutationFn: createBlogPostApi, onSuccess: refresh }),
    updatePost: useMutation({ mutationFn: updateBlogPostApi, onSuccess: refresh }),
    deletePost: useMutation({ mutationFn: deleteBlogPostApi, onSuccess: refresh }),
  };
}

export function usePaginatedBlogPosts(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    categoryId?: string;
  } = {}
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const status = params.status ?? "all";
  const categoryId = params.categoryId ?? "all";
  const query = useQuery({
    queryKey: [
      ...BLOG_QUERY_KEY,
      "posts",
      "page",
      page,
      perPage,
      search,
      status,
      categoryId,
    ],
    queryFn: () =>
      getBlogPostsPageApi({ page, perPage, search, status, categoryId }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  return {
    ...query,
    posts: pagination.data,
    pagination,
  };
}

export function useBlogPost(id: number) {
  return useQuery({
    queryKey: [...BLOG_QUERY_KEY, "post", id],
    queryFn: () => getBlogPostApi(id),
    enabled: Number.isFinite(id),
  });
}

export function useBlogPostViews(id: number, enabled: boolean) {
  return useQuery({
    queryKey: [...BLOG_QUERY_KEY, "post", id, "views"],
    queryFn: () => getBlogPostViewsApi(id),
    enabled: enabled && Number.isFinite(id),
  });
}

export function useBlogComments() {
  const refresh = useRefreshBlog();
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "comments"],
    queryFn: getBlogCommentsApi,
  });
  return {
    ...query,
    comments: query.data ?? [],
    updateComment: useMutation({ mutationFn: updateBlogCommentApi, onSuccess: refresh }),
    deleteComment: useMutation({ mutationFn: deleteBlogCommentApi, onSuccess: refresh }),
  };
}
