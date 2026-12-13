import apiClient from "@/app/api/interceptor";
import { normalizePaginatedResponse, type PaginatedResponse } from "@/lib/api/pagination";
import type {
  AdminSubscriptionRecord,
  AdminSubscriptionTransaction,
  MonetizationSettings,
  MonetizationSummary,
  UpdateMonetizationSettingsPayload,
} from "../types/monetization.type";

interface ApiResponse<T> {
  status: boolean;
  message?: string;
  data: T;
}

export async function getAdminMonetizationSummaryApi(): Promise<MonetizationSummary> {
  const { data } = await apiClient.get<ApiResponse<MonetizationSummary>>(
    "/admin/monetization/summary",
  );
  return data.data;
}

export async function getAdminMonetizationSettingsApi(): Promise<MonetizationSettings> {
  const { data } = await apiClient.get<ApiResponse<MonetizationSettings>>(
    "/admin/monetization/settings",
  );
  return data.data;
}

export async function updateAdminMonetizationSettingsApi(
  payload: UpdateMonetizationSettingsPayload,
): Promise<MonetizationSettings> {
  const { data } = await apiClient.put<ApiResponse<MonetizationSettings>>(
    "/admin/monetization/settings",
    payload,
  );
  return data.data;
}

export async function getAdminSubscriptionsApi(
  params: { tier?: string; status?: string; page?: number; perPage?: number } = {},
): Promise<PaginatedResponse<AdminSubscriptionRecord>> {
  const perPage = params.perPage ?? 20;
  const { data } = await apiClient.get<
    ApiResponse<PaginatedResponse<AdminSubscriptionRecord> | AdminSubscriptionRecord[]>
  >("/admin/monetization/subscriptions", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(params.tier && params.tier !== "all" ? { tier: params.tier } : {}),
      ...(params.status && params.status !== "all"
        ? { status: params.status }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}

export async function getAdminSubscriptionTransactionsApi(
  params: { status?: string; page?: number; perPage?: number } = {},
): Promise<PaginatedResponse<AdminSubscriptionTransaction>> {
  const perPage = params.perPage ?? 20;
  const { data } = await apiClient.get<
    ApiResponse<
      PaginatedResponse<AdminSubscriptionTransaction> | AdminSubscriptionTransaction[]
    >
  >("/admin/monetization/transactions", {
    params: {
      page: params.page ?? 1,
      per_page: perPage,
      ...(params.status && params.status !== "all"
        ? { status: params.status }
        : {}),
    },
  });
  return normalizePaginatedResponse(data.data, perPage);
}
