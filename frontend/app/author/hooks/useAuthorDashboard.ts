import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseApiError } from "@/app/api/error";
import type { TagOption } from "@/app/components/form/TagInput";
import { slugify } from "@/lib/utils";
import {
  createAuthorPostApi,
  createAuthorTagApi,
  deleteAuthorPostApi,
  enableAuthorPaidSubscriptionsApi,
  getAuthorAnalyticsApi,
  getAuthorCategoriesApi,
  getAuthorDashboardApi,
  getAuthorEarningsApi,
  getAuthorFollowersPageApi,
  getAuthorNotificationsApi,
  getAuthorPostApi,
  getAuthorProfileApi,
  getAuthorSubscribersApi,
  getAuthorTagsApi,
  publishAuthorPostApi,
  updateAuthorPostApi,
  updateAuthorPostStatusApi,
  updateAuthorProfileApi,
  updateAuthorSettingsApi,
} from "../api/author.api";
import type { AuthorSortOption } from "../types/author-dashboard.type";

const AUTHOR_QUERY_KEY = ["author-studio"];

function useRefreshAuthorStudio() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: AUTHOR_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["public-blog"] });
  };
}

export function useAuthorDashboard(
  params: {
    page?: number;
    perPage?: number;
    search?: string;
    status?: string;
    sort?: AuthorSortOption;
  } = {},
) {
  const refresh = useRefreshAuthorStudio();
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 10;
  const search = params.search ?? "";
  const status = params.status ?? "all";
  const sort = params.sort ?? "newest";

  const query = useQuery({
    queryKey: [
      ...AUTHOR_QUERY_KEY,
      "dashboard",
      page,
      perPage,
      search,
      status,
      sort,
    ],
    queryFn: () =>
      getAuthorDashboardApi({ page, perPage, search, status, sort }),
  });

  return {
    ...query,
    overview: query.data,
    updatePostStatus: useMutation({
      mutationFn: updateAuthorPostStatusApi,
      onSuccess: refresh,
    }),
    deletePost: useMutation({
      mutationFn: deleteAuthorPostApi,
      onSuccess: refresh,
    }),
  };
}

export function useAuthorPost(id: number) {
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "post", id],
    queryFn: () => getAuthorPostApi(id),
    enabled: Number.isFinite(id) && id > 0,
  });
}

export function useAuthorCategories() {
  const query = useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "categories"],
    queryFn: getAuthorCategoriesApi,
  });
  return {
    ...query,
    categories: query.data ?? [],
  };
}

export function useAuthorPostMutations() {
  const refresh = useRefreshAuthorStudio();
  return {
    createPost: useMutation({
      mutationFn: createAuthorPostApi,
      onSuccess: refresh,
    }),
    updatePost: useMutation({
      mutationFn: updateAuthorPostApi,
      onSuccess: refresh,
    }),
    publishPost: useMutation({
      mutationFn: publishAuthorPostApi,
      onSuccess: refresh,
    }),
    enablePaidSubscriptions: useMutation({
      mutationFn: enableAuthorPaidSubscriptionsApi,
      onSuccess: refresh,
    }),
    updatePostStatus: useMutation({
      mutationFn: updateAuthorPostStatusApi,
      onSuccess: refresh,
    }),
    deletePost: useMutation({
      mutationFn: deleteAuthorPostApi,
      onSuccess: refresh,
    }),
  };
}

export function useAuthorTagInput() {
  const refresh = useRefreshAuthorStudio();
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
    queryKey: [...AUTHOR_QUERY_KEY, "tags", debouncedQuery],
    queryFn: () => getAuthorTagsApi(debouncedQuery, 20),
  });

  const createTagMutation = useMutation({
    mutationFn: createAuthorTagApi,
    onSuccess: refresh,
  });

  const suggestions: TagOption[] = (pickerQuery.data ?? []).map((tag) => ({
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

export function useAuthorAnalytics(days = 30) {
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "analytics", days],
    queryFn: () => getAuthorAnalyticsApi(days),
  });
}

export function useAuthorFollowers(page = 1, perPage = 20) {
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "followers", page, perPage],
    queryFn: () => getAuthorFollowersPageApi({ page, perPage }),
  });
}

export function useAuthorSubscribers(
  params: { tier?: string; status?: string; page?: number; perPage?: number } = {},
) {
  const tier = params.tier ?? "all";
  const status = params.status ?? "all";
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "subscribers", tier, status, page, perPage],
    queryFn: () => getAuthorSubscribersApi({ tier, status, page, perPage }),
  });
}

export function useAuthorEarnings(page = 1, perPage = 20) {
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "earnings", page, perPage],
    queryFn: () => getAuthorEarningsApi({ page, perPage }),
  });
}

export function useAuthorNotifications(limit = 10) {
  return useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "notifications", limit],
    queryFn: () => getAuthorNotificationsApi(limit),
  });
}

export function useAuthorProfile() {
  const refresh = useRefreshAuthorStudio();
  const query = useQuery({
    queryKey: [...AUTHOR_QUERY_KEY, "profile"],
    queryFn: getAuthorProfileApi,
  });

  return {
    ...query,
    profile: query.data,
    updateProfile: useMutation({
      mutationFn: updateAuthorProfileApi,
      onSuccess: refresh,
    }),
    updateSettings: useMutation({
      mutationFn: updateAuthorSettingsApi,
      onSuccess: refresh,
    }),
  };
}
