import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelReaderSubscriptionApi,
  getPublicBlogCategories,
  getPublicBlogPost,
  getPublicBlogPosts,
  getPublicBlogPostsPage,
  getRecentPublicBlogPosts,
  getTopPublicBlogCategories,
  initializePaidSubscriptionApi,
  submitBlogCommentApi,
  subscribeFreeAuthorApi,
  verifyPaidSubscriptionApi,
} from "../api/blog.api";

export function useBlogCategories() {
  return useQuery({
    queryKey: ["public-blog", "categories"],
    queryFn: ({ signal }) => getPublicBlogCategories(signal),
    retry: false,
  });
}

export function useTopBlogCategories(limit = 5) {
  return useQuery({
    queryKey: ["public-blog", "categories", "top", limit],
    queryFn: ({ signal }) => getTopPublicBlogCategories(limit, signal),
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

export function useRecentPublicBlogPosts(limit = 10) {
  return useQuery({
    queryKey: ["public-blog", "posts", "recent", limit],
    queryFn: ({ signal }) => getRecentPublicBlogPosts(limit, signal),
    retry: false,
  });
}

export function useReaderSubscriptionMutations() {
  const queryClient = useQueryClient();
  const refreshBlog = () => {
    void queryClient.invalidateQueries({ queryKey: ["public-blog"] });
  };

  return {
    subscribeFree: useMutation({
      mutationFn: subscribeFreeAuthorApi,
      onSuccess: refreshBlog,
    }),
    initializePaid: useMutation({
      mutationFn: ({
        authorUserId,
        returnTo,
      }: {
        authorUserId: number;
        returnTo?: string;
      }) => initializePaidSubscriptionApi(authorUserId, returnTo),
    }),
    verifyPaid: useMutation({
      mutationFn: verifyPaidSubscriptionApi,
      onSuccess: refreshBlog,
    }),
    cancelSubscription: useMutation({
      mutationFn: cancelReaderSubscriptionApi,
      onSuccess: refreshBlog,
    }),
    submitComment: useMutation({
      mutationFn: ({ slug, comment }: { slug: string; comment: string }) =>
        submitBlogCommentApi(slug, comment),
      onSuccess: refreshBlog,
    }),
  };
}
