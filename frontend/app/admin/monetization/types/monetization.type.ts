export interface MonetizationSettings {
  id?: number;
  monthly_price_minor: number;
  currency: string;
  platform_commission_percent: number;
  author_commission_percent: number;
  paystack_plan_code?: string | null;
  paystack_plan_amount_minor?: number | null;
  paystack_plan_currency?: string | null;
  is_paid_subscriptions_active: boolean;
  paystack_configured?: boolean;
  preview_platform_fee_minor?: number;
  preview_author_net_minor?: number;
  warning?: string | null;
}

export interface MonetizationSummary {
  gross_revenue_minor: number;
  platform_commission_minor: number;
  author_earnings_minor: number;
  active_paid_subscriptions: number;
  active_free_subscriptions: number;
  cancelled_paid_subscriptions: number;
  paid_enabled_authors: number;
  successful_transactions_count: number;
  settings: MonetizationSettings;
}

export interface AdminSubscriptionRecord {
  id: number;
  author_id: number;
  user_id: number;
  tier: "free" | "paid";
  status: string;
  price_minor: number;
  currency: string;
  platform_commission_percent: number;
  author_commission_percent: number;
  started_at?: string | null;
  current_period_end?: string | null;
  created_at?: string | null;
  author?: {
    id?: number;
    user_id?: number;
    name?: string;
    display_name?: string;
  } | null;
  subscriber?: {
    id?: number;
    name?: string;
    email?: string;
    username?: string;
  } | null;
}

export interface AdminSubscriptionTransaction {
  id: number;
  subscription_id: number;
  author_id: number;
  user_id: number;
  paystack_reference: string;
  paystack_plan_code?: string | null;
  currency: string;
  gross_amount_minor: number;
  platform_fee_minor: number;
  author_net_minor: number;
  platform_commission_percent: number;
  author_commission_percent: number;
  status: string;
  paid_at?: string | null;
  created_at?: string | null;
  author?: {
    id?: number;
    user_id?: number;
    name?: string;
    display_name?: string;
  } | null;
  subscriber?: {
    id?: number;
    name?: string;
    email?: string;
    username?: string;
  } | null;
}

export interface UpdateMonetizationSettingsPayload {
  monthly_price_minor: number;
  currency: string;
  platform_commission_percent: number;
  is_paid_subscriptions_active: boolean;
  sync_paystack_plan?: boolean;
}
