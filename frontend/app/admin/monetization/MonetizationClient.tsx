"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Coins,
  CreditCard,
  DollarSign,
  Loader2,
  Percent,
  RefreshCw,
  Users,
} from "lucide-react";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import {
  DocsError,
  DocsPanel,
  inputClassName,
} from "@/app/admin/docs/components/DocsUi";
import {
  formatMinorCurrency,
  toMajorInputValue,
  toMinorUnits,
} from "@/lib/money";
import {
  useAdminMonetizationSettings,
  useAdminMonetizationSummary,
  useAdminSubscriptions,
  useAdminSubscriptionTransactions,
} from "./hooks/useMonetization";
import type {
  MonetizationSettings,
  UpdateMonetizationSettingsPayload,
} from "./types/monetization.type";

const SUPPORTED_CURRENCIES = ["NGN", "USD", "GHS", "KES", "ZAR"] as const;

interface MonetizationSettingsFormProps {
  initialSettings?: MonetizationSettings | null;
  onSave: (payload: UpdateMonetizationSettingsPayload) => Promise<MonetizationSettings>;
  isSaving: boolean;
  onSaveFeedback: (error: string, success: string) => void;
}

function MonetizationSettingsForm({
  initialSettings,
  onSave,
  isSaving,
  onSaveFeedback,
}: MonetizationSettingsFormProps) {
  const [currency, setCurrency] = useState(
    initialSettings?.currency || "NGN",
  );
  const [priceMajor, setPriceMajor] = useState(
    initialSettings
      ? toMajorInputValue(initialSettings.monthly_price_minor) || "5000"
      : "5000",
  );
  const [platformPct, setPlatformPct] = useState(
    initialSettings
      ? String(initialSettings.platform_commission_percent ?? 20)
      : "20",
  );
  const [paidActive, setPaidActive] = useState(
    initialSettings ? Boolean(initialSettings.is_paid_subscriptions_active) : true,
  );
  const [syncPlan, setSyncPlan] = useState(false);

  const parsedPlatformPct = Math.min(
    100,
    Math.max(0, Number(platformPct) || 0),
  );
  const parsedAuthorPct = Math.round((100 - parsedPlatformPct) * 100) / 100;
  const parsedPriceMinor = toMinorUnits(priceMajor) ?? 0;
  const previewFeeMinor = Math.round(
    (parsedPriceMinor * parsedPlatformPct) / 100,
  );
  const previewAuthorMinor = Math.max(0, parsedPriceMinor - previewFeeMinor);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    onSaveFeedback("", "");

    const minor = toMinorUnits(priceMajor);
    if (!minor || minor < 100) {
      onSaveFeedback("Monthly subscription price must be at least 1.00.", "");
      return;
    }

    const numericPct = Number(platformPct);
    if (!Number.isFinite(numericPct) || numericPct < 0 || numericPct > 100) {
      onSaveFeedback(
        "Platform commission percent must be between 0 and 100.",
        "",
      );
      return;
    }

    try {
      const updated = await onSave({
        monthly_price_minor: minor,
        currency,
        platform_commission_percent: Math.round(numericPct * 100) / 100,
        is_paid_subscriptions_active: paidActive,
        sync_paystack_plan: syncPlan,
      });
      setSyncPlan(false);
      onSaveFeedback(
        "",
        updated.warning
          ? updated.warning
          : "Subscription pricing and commission split saved.",
      );
    } catch {
      // handled cleanly via mutation error state in parent
    }
  };

  return (
    <DocsPanel>
      <form onSubmit={handleSubmit} className="space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Monthly Plan & Revenue Split
            </h2>
            <p className="text-xs text-foreground-muted">
              Changes sync cleanly with Paystack when your API key is configured.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              initialSettings?.paystack_plan_code
                ? "bg-accent/15 text-accent"
                : "border border-border bg-background-alt text-foreground-muted"
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            {initialSettings?.paystack_plan_code
              ? `Paystack Plan: ${initialSettings.paystack_plan_code}`
              : initialSettings?.paystack_configured
                ? "Plan will sync on save"
                : "Paystack keys missing (.env)"}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="monetization-currency"
              className="text-xs font-semibold text-foreground"
            >
              Currency
            </label>
            <select
              id="monetization-currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              className={inputClassName}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="monetization-price"
              className="text-xs font-semibold text-foreground"
            >
              Monthly Price ({currency})
            </label>
            <div className="relative">
              <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                id="monetization-price"
                type="number"
                step="0.01"
                min="1"
                required
                value={priceMajor}
                onChange={(event) => setPriceMajor(event.target.value)}
                className={`${inputClassName} pl-9`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="monetization-platform-pct"
              className="text-xs font-semibold text-foreground"
            >
              Platform Commission (%)
            </label>
            <div className="relative">
              <Percent className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
              <input
                id="monetization-platform-pct"
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                value={platformPct}
                onChange={(event) => setPlatformPct(event.target.value)}
                className={`${inputClassName} pl-9`}
              />
            </div>
            <p className="text-[11px] text-foreground-muted">
              Author Commission:{" "}
              <strong className="text-accent">{parsedAuthorPct}%</strong>
            </p>
          </div>
        </div>

        {/* Live Commission Split Preview */}
        <div className="rounded-xl border border-border bg-background-alt/70 p-4 text-xs">
          <p className="font-semibold text-foreground">
            Live Billing Split Preview
          </p>
          <p className="mt-1 text-foreground-muted">
            For every{" "}
            <strong className="text-foreground">
              {formatMinorCurrency(parsedPriceMinor, currency)}
            </strong>{" "}
            monthly payment: Platform receives{" "}
            <strong className="text-primary">
              {formatMinorCurrency(previewFeeMinor, currency)} ({parsedPlatformPct}%)
            </strong>{" "}
            · Author earns{" "}
            <strong className="text-accent">
              {formatMinorCurrency(previewAuthorMinor, currency)} ({parsedAuthorPct}%)
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="space-y-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
              <input
                type="checkbox"
                checked={paidActive}
                onChange={(event) => setPaidActive(event.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              Enable monthly paid subscriptions platform-wide
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground-muted">
              <input
                type="checkbox"
                checked={syncPlan}
                onChange={(event) => setSyncPlan(event.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <RefreshCw className="h-3.5 w-3.5" />
              Force sync a fresh Paystack monthly plan code on save
            </label>
          </div>

          <GradientButton
            type="submit"
            size="md"
            rounded="md"
            disabled={isSaving}
          >
            {isSaving ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </span>
            ) : (
              "Save Pricing & Commission"
            )}
          </GradientButton>
        </div>
      </form>
    </DocsPanel>
  );
}

export default function MonetizationClient() {
  const summaryQuery = useAdminMonetizationSummary();
  const settingsQuery = useAdminMonetizationSettings();

  const [formError, setFormError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const [activeTab, setActiveTab] = useState<"transactions" | "subscriptions">(
    "transactions",
  );
  const [txPage, setTxPage] = useState(1);
  const [subPage, setSubPage] = useState(1);
  const [subTierFilter, setSubTierFilter] = useState<"all" | "paid" | "free">(
    "all",
  );

  const txQuery = useAdminSubscriptionTransactions({ page: txPage, perPage: 20 });
  const subQuery = useAdminSubscriptions({
    tier: subTierFilter,
    page: subPage,
    perPage: 20,
  });

  const summary = summaryQuery.data;
  const loadedSettings = settingsQuery.data;
  const summaryCurrency =
    summary?.settings?.currency ?? loadedSettings?.currency ?? "NGN";
  const settingsFormKey = loadedSettings
    ? `${loadedSettings.currency}-${loadedSettings.monthly_price_minor}-${loadedSettings.platform_commission_percent}-${loadedSettings.is_paid_subscriptions_active}-${loadedSettings.paystack_plan_code ?? ""}`
    : "default";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Revenue & Paystack
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          Subscription Pricing & Commissions
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Configure monthly author subscription pricing via Paystack and manage the platform vs. author revenue split.
        </p>
      </div>

      {(settingsQuery.error ||
        summaryQuery.error ||
        settingsQuery.updateSettings.error ||
        formError) && (
        <DocsError
          error={
            settingsQuery.updateSettings.error ||
            settingsQuery.error ||
            summaryQuery.error
          }
          fallback={formError || "Unable to load monetization configuration."}
        />
      )}

      {saveSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 text-accent" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Platform Revenue KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Gross Revenue
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
              {formatMinorCurrency(
                summary?.gross_revenue_minor ?? 0,
                summaryCurrency,
              )}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Platform Commission
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-primary">
              {formatMinorCurrency(
                summary?.platform_commission_minor ?? 0,
                summaryCurrency,
              )}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Author Earnings
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-accent">
              {formatMinorCurrency(
                summary?.author_earnings_minor ?? 0,
                summaryCurrency,
              )}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Active Paid Subscribers
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
              {summary?.active_paid_subscriptions ?? 0}
            </p>
          </div>
        </DocsPanel>
      </div>

      {/* Pricing & Commission Form */}
      <MonetizationSettingsForm
        key={settingsFormKey}
        initialSettings={loadedSettings}
        onSave={(payload) => settingsQuery.updateSettings.mutateAsync(payload)}
        isSaving={settingsQuery.updateSettings.isPending}
        onSaveFeedback={(err, ok) => {
          setFormError(err);
          setSaveSuccess(ok);
        }}
      />

      {/* Ledger Tables */}
      <DocsPanel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "transactions"
                  ? "bg-foreground text-background"
                  : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              Transactions ({txQuery.data?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("subscriptions")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "subscriptions"
                  ? "bg-foreground text-background"
                  : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Subscriptions ({subQuery.data?.total ?? 0})
            </button>
          </div>

          {activeTab === "subscriptions" && (
            <div className="flex items-center gap-1.5">
              {(["all", "paid", "free"] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => {
                    setSubTierFilter(tier);
                    setSubPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                    subTierFilter === tier
                      ? "bg-primary/12 text-primary"
                      : "border border-border bg-background-alt text-foreground-muted hover:text-foreground"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          )}
        </div>

        {activeTab === "transactions" ? (
          txQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-foreground-muted">
              Loading transactions...
            </div>
          ) : (txQuery.data?.data ?? []).length === 0 ? (
            <div className="p-12 text-center text-sm text-foreground-muted">
              No Paystack subscription transactions recorded yet.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-background-alt/60 text-foreground-muted">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Author</th>
                      <th className="px-4 py-3 font-semibold">Subscriber</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Gross</th>
                      <th className="px-4 py-3 font-semibold">Platform</th>
                      <th className="px-4 py-3 font-semibold">Author Net</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(txQuery.data?.data ?? []).map((tx) => (
                      <tr key={tx.id} className="hover:bg-background-alt/40">
                        <td className="px-5 py-3.5 font-semibold text-foreground">
                          {tx.author?.display_name || tx.author?.name || `#${tx.author_id}`}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-foreground">
                            {tx.subscriber?.name || `#${tx.user_id}`}
                          </p>
                          <p className="text-[11px] text-foreground-muted">
                            {tx.subscriber?.email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-foreground-muted">
                          {tx.paystack_reference}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-foreground">
                          {formatMinorCurrency(tx.gross_amount_minor, tx.currency)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-primary">
                          {formatMinorCurrency(tx.platform_fee_minor, tx.currency)} (
                          {tx.platform_commission_percent}%)
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-accent">
                          {formatMinorCurrency(tx.author_net_minor, tx.currency)}
                        </td>
                        <td className="px-5 py-3.5 capitalize">{tx.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {txQuery.data && (
                <PaginationBar
                  currentPage={txQuery.data.current_page}
                  lastPage={txQuery.data.last_page}
                  total={txQuery.data.total}
                  from={txQuery.data.from}
                  to={txQuery.data.to}
                  onPageChange={setTxPage}
                  disabled={txQuery.isFetching}
                  itemLabel="transactions"
                />
              )}
            </>
          )
        ) : subQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading subscriptions...
          </div>
        ) : (subQuery.data?.data ?? []).length === 0 ? (
          <div className="p-12 text-center text-sm text-foreground-muted">
            No subscriptions found yet.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-background-alt/60 text-foreground-muted">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Author</th>
                    <th className="px-4 py-3 font-semibold">Subscriber</th>
                    <th className="px-4 py-3 font-semibold">Tier</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Monthly Price</th>
                    <th className="px-5 py-3 font-semibold">Period End</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(subQuery.data?.data ?? []).map((sub) => (
                    <tr key={sub.id} className="hover:bg-background-alt/40">
                      <td className="px-5 py-3.5 font-semibold text-foreground">
                        {sub.author?.display_name || sub.author?.name || `#${sub.author_id}`}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-foreground">
                          {sub.subscriber?.name || `#${sub.user_id}`}
                        </p>
                        <p className="text-[11px] text-foreground-muted">
                          {sub.subscriber?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 capitalize">{sub.tier}</td>
                      <td className="px-4 py-3.5 capitalize">
                        {sub.status.replace("_", " ")}
                      </td>
                      <td className="px-4 py-3.5">
                        {sub.tier === "paid"
                          ? `${formatMinorCurrency(sub.price_minor, sub.currency)}/mo`
                          : "Free"}
                      </td>
                      <td className="px-5 py-3.5 text-foreground-muted">
                        {sub.current_period_end
                          ? new Date(sub.current_period_end).toLocaleDateString()
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {subQuery.data && (
              <PaginationBar
                currentPage={subQuery.data.current_page}
                lastPage={subQuery.data.last_page}
                total={subQuery.data.total}
                from={subQuery.data.from}
                to={subQuery.data.to}
                onPageChange={setSubPage}
                disabled={subQuery.isFetching}
                itemLabel="subscriptions"
              />
            )}
          </>
        )}
      </DocsPanel>
    </div>
  );
}
