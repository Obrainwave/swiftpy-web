import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminMonetizationSettingsApi,
  getAdminMonetizationSummaryApi,
  getAdminSubscriptionsApi,
  getAdminSubscriptionTransactionsApi,
  updateAdminMonetizationSettingsApi,
} from "../api/monetization.api";

const MONETIZATION_KEY = ["admin-monetization"];

export function useAdminMonetizationSummary() {
  return useQuery({
    queryKey: [...MONETIZATION_KEY, "summary"],
    queryFn: getAdminMonetizationSummaryApi,
  });
}

export function useAdminMonetizationSettings() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...MONETIZATION_KEY, "settings"],
    queryFn: getAdminMonetizationSettingsApi,
  });

  const updateSettings = useMutation({
    mutationFn: updateAdminMonetizationSettingsApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MONETIZATION_KEY });
      void queryClient.invalidateQueries({ queryKey: ["author-studio"] });
    },
  });

  return {
    ...query,
    updateSettings,
  };
}

export function useAdminSubscriptions(
  params: { tier?: string; status?: string; page?: number; perPage?: number } = {},
) {
  const tier = params.tier ?? "all";
  const status = params.status ?? "all";
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  return useQuery({
    queryKey: [...MONETIZATION_KEY, "subscriptions", tier, status, page, perPage],
    queryFn: () => getAdminSubscriptionsApi({ tier, status, page, perPage }),
  });
}

export function useAdminSubscriptionTransactions(
  params: { status?: string; page?: number; perPage?: number } = {},
) {
  const status = params.status ?? "all";
  const page = params.page ?? 1;
  const perPage = params.perPage ?? 20;
  return useQuery({
    queryKey: [...MONETIZATION_KEY, "transactions", status, page, perPage],
    queryFn: () => getAdminSubscriptionTransactionsApi({ status, page, perPage }),
  });
}
