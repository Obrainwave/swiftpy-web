import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBlogCategoryApi,
  createBlogPostApi,
  deleteBlogCategoryApi,
  deleteBlogCommentApi,
  deleteBlogPostApi,
  getBlogAuthorsApi,
  getBlogCategoriesApi,
  getBlogCommentsApi,
  getBlogPostApi,
  getBlogPostViewsApi,
  getBlogPostsApi,
  updateBlogCategoryApi,
  updateBlogCommentApi,
  updateBlogPostApi,
} from "../api/blog.api";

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
