import { useEffect, useState } from "react";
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
  createBlogTagApi,
  deleteBlogTagApi,
  getBlogTagsApi,
  getBlogTagsPageApi,
  updateBlogTagApi,
} from "../api/blog.api";
import { parseApiError } from "@/app/api/error";
import type { TagOption } from "@/app/components/form/TagInput";
import { normalizePaginatedResponse } from "@/lib/api/pagination";
import { slugify } from "@/lib/utils";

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

export function useBlogTags() {
  const refresh = useRefreshBlog();
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "tags"],
    queryFn: getBlogTagsApi,
  });
  return {
    ...query,
    tags: query.data ?? [],
    createTag: useMutation({ mutationFn: createBlogTagApi, onSuccess: refresh }),
    updateTag: useMutation({ mutationFn: updateBlogTagApi, onSuccess: refresh }),
    deleteTag: useMutation({ mutationFn: deleteBlogTagApi, onSuccess: refresh }),
  };
}

export function usePaginatedBlogTags(
  params: { page?: number; perPage?: number; search?: string } = {}
) {
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  const search = params.search ?? "";
  const query = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "tags", "page", page, perPage, search],
    queryFn: () => getBlogTagsPageApi({ page, perPage, search }),
  });
  const pagination = normalizePaginatedResponse(query.data ?? [], perPage);
  return {
    ...query,
    tags: pagination.data,
    pagination,
  };
}

export function useBlogTagInput() {
  const refresh = useRefreshBlog();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  const pickerQuery = useQuery({
    queryKey: [...BLOG_QUERY_KEY, "tags", "picker", debouncedQuery],
    queryFn: () =>
      getBlogTagsPageApi({
        page: 1,
        perPage: 20,
        search: debouncedQuery,
        isActive: true,
      }),
  });

  const createTagMutation = useMutation({
    mutationFn: createBlogTagApi,
    onSuccess: refresh,
  });

  const suggestions: TagOption[] = (pickerQuery.data?.data ?? []).map((tag) => ({
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
  }));

  const createTagOption = async (name: string): Promise<TagOption | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    setActionError(null);
    try {
      const created = await createTagMutation.mutateAsync({
        name: trimmed,
        slug: slugify(trimmed),
        is_active: true,
      });
      return {
        id: created.id,
        name: created.name,
        slug: created.slug,
      };
    } catch (err) {
      setActionError(parseApiError(err, "Unable to create tag.").message);
      return null;
    }
  };

  const searchError =
    actionError ??
    (pickerQuery.error
      ? parseApiError(pickerQuery.error, "Unable to search tags.").message
      : null);

  return {
    query,
    setQuery: (next: string) => {
      setActionError(null);
      setQuery(next);
      if (!next.trim()) {
        setDebouncedQuery("");
      }
    },
    suggestions,
    isLoading: pickerQuery.isLoading || pickerQuery.isFetching,
    isCreating: createTagMutation.isPending,
    searchError,
    createTagOption,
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
