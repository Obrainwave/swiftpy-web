"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Coins,
  Crown,
  Loader2,
  UserCheck,
  Users,
} from "lucide-react";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { PaginationBar } from "@/app/components/utils/PaginationBar";
import { formatMinorCurrency } from "@/lib/money";
import {
  DocsError,
  DocsPanel,
  formatAuthorPostDate,
} from "../components/AuthorUi";
import {
  useAuthorEarnings,
  useAuthorPostMutations,
  useAuthorSubscribers,
} from "../hooks/useAuthorDashboard";

export default function AuthorFollowersClient() {
  const [activeTab, setActiveTab] = useState<"subscribers" | "earnings">(
    "subscribers",
  );
  const [tierFilter, setTierFilter] = useState<"all" | "paid" | "free">("all");
  const [subPage, setSubPage] = useState(1);
  const [txPage, setTxPage] = useState(1);

  const subscribersQuery = useAuthorSubscribers({
    tier: tierFilter,
    page: subPage,
    perPage: 20,
  });
  const earningsQuery = useAuthorEarnings(txPage, 20);
  const { enablePaidSubscriptions } = useAuthorPostMutations();

  const overview = subscribersQuery.data;
  const summary = overview?.summary ?? earningsQuery.data?.summary;
  const settings = overview?.settings ?? earningsQuery.data?.settings;
  const authorFlags = overview?.author ?? earningsQuery.data?.author;
  const currency = settings?.currency ?? "NGN";
  const paidEnabled = Boolean(authorFlags?.paid_subscriptions_enabled);
  const globalPaidActive = Boolean(settings?.is_paid_subscriptions_active ?? true);

  const subscriberItems = overview?.subscribers?.data ?? [];
  const transactionItems = earningsQuery.data?.transactions?.data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Audience & Revenue
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Subscribers & Earnings
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Manage free and monthly paid subscribers and track your subscription revenue share.
          </p>
        </div>

        {settings && (
          <div className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs">
            <p className="font-semibold text-foreground">
              {formatMinorCurrency(settings.monthly_price_minor, currency)}/month plan
            </p>
            <p className="mt-0.5 text-foreground-muted">
              You keep{" "}
              <span className="font-semibold text-accent">
                {settings.author_commission_percent}%
              </span>{" "}
              ({settings.platform_commission_percent}% platform fee)
            </p>
          </div>
        )}
      </div>

      {(subscribersQuery.error || earningsQuery.error || enablePaidSubscriptions.error) && (
        <DocsError
          error={
            subscribersQuery.error ||
            earningsQuery.error ||
            enablePaidSubscriptions.error
          }
          fallback="Unable to load subscriber metrics."
        />
      )}

      {!paidEnabled && (
        <DocsPanel>
          <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                <Crown className="h-3.5 w-3.5" />
                Paid Subscriptions Off
              </div>
              <h2 className="text-base font-bold text-foreground">
                Turn on monthly paid subscriptions via Paystack
              </h2>
              <p className="text-xs text-foreground-muted">
                {globalPaidActive
                  ? `Publish paid-subscriber-only articles and earn ${settings?.author_commission_percent ?? 80}% of every ${formatMinorCurrency(settings?.monthly_price_minor ?? 500000, currency)}/month subscription.`
                  : "Paid subscriptions are currently paused globally by the platform administrator."}
              </p>
            </div>
            {globalPaidActive && (
              <GradientButton
                type="button"
                size="sm"
                rounded="md"
                disabled={enablePaidSubscriptions.isPending}
                onClick={() => enablePaidSubscriptions.mutate()}
                className="shrink-0"
              >
                {enablePaidSubscriptions.isPending ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Enabling...
                  </span>
                ) : (
                  "Turn on paid subscriptions"
                )}
              </GradientButton>
            )}
          </div>
        </DocsPanel>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Active Subscribers
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
              {summary?.active_subscribers_count ?? 0}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Paid Subscribers
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-primary">
              {summary?.paid_subscribers_count ?? 0}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Free Subscribers
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
              {summary?.free_subscribers_count ?? 0}
            </p>
          </div>
        </DocsPanel>
        <DocsPanel>
          <div className="p-4">
            <p className="text-xs font-medium text-foreground-muted">
              Your Net Earnings
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-accent">
              {formatMinorCurrency(summary?.author_net_minor ?? 0, currency)}
            </p>
          </div>
        </DocsPanel>
      </div>

      {/* Tab Header */}
      <DocsPanel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("subscribers")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "subscribers"
                  ? "bg-foreground text-background"
                  : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Subscribers ({overview?.subscribers?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("earnings")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === "earnings"
                  ? "bg-foreground text-background"
                  : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
              }`}
            >
              <Coins className="h-3.5 w-3.5" />
              Earnings History ({earningsQuery.data?.transactions?.total ?? 0})
            </button>
          </div>

          {activeTab === "subscribers" && (
            <div className="flex items-center gap-1.5">
              {(["all", "paid", "free"] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => {
                    setTierFilter(tier);
                    setSubPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                    tierFilter === tier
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

        {activeTab === "subscribers" ? (
          subscribersQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-foreground-muted">
              Loading subscribers...
            </div>
          ) : subscriberItems.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <UserCheck
                className="mx-auto h-8 w-8 text-foreground-muted/60"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-foreground">
                No subscribers yet.
              </p>
              <p className="mt-1 text-xs text-foreground-muted">
                Readers who subscribe (free or paid) on your blog posts will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-border">
                {subscriberItems.map((item) => {
                  const name = item.subscriber?.name || "SwiftPY Reader";
                  const initial = name.slice(0, 1).toUpperCase();
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                          {initial}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {name}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                                item.tier === "paid"
                                  ? "bg-primary/12 text-primary"
                                  : "bg-background-alt text-foreground-muted border border-border"
                              }`}
                            >
                              {item.tier === "paid" && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {item.tier}
                            </span>
                            <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium capitalize text-foreground-muted">
                              {item.status.replace("_", " ")}
                            </span>
                          </div>
                          {(item.subscriber?.email || item.subscriber?.username) && (
                            <p className="truncate text-xs text-foreground-muted">
                              {item.subscriber.email ||
                                `@${item.subscriber.username}`}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-xs text-foreground-muted">
                        <p className="font-medium text-foreground">
                          {item.tier === "paid"
                            ? `${formatMinorCurrency(item.price_minor, item.currency)}/mo`
                            : "Free tier"}
                        </p>
                        <p>
                          Subscribed{" "}
                          {formatAuthorPostDate(
                            item.started_at || item.created_at || "",
                          )}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {overview?.subscribers && (
                <PaginationBar
                  currentPage={overview.subscribers.current_page}
                  lastPage={overview.subscribers.last_page}
                  total={overview.subscribers.total}
                  from={overview.subscribers.from}
                  to={overview.subscribers.to}
                  onPageChange={setSubPage}
                  disabled={subscribersQuery.isFetching}
                  itemLabel="subscribers"
                />
              )}
            </>
          )
        ) : earningsQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-foreground-muted">
            Loading earnings history...
          </div>
        ) : transactionItems.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Coins className="mx-auto h-8 w-8 text-foreground-muted/60" />
            <p className="mt-3 text-sm font-semibold text-foreground">
              No paid subscription transactions yet.
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              Each monthly Paystack payment and your net revenue split will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-background-alt/60 text-foreground-muted">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Subscriber</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Gross</th>
                    <th className="px-4 py-3 font-semibold">Platform Fee</th>
                    <th className="px-4 py-3 font-semibold">Your Net</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactionItems.map((tx) => (
                    <tr key={tx.id} className="hover:bg-background-alt/40">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-foreground">
                          {tx.subscriber?.name || "Reader"}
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
                      <td className="px-4 py-3.5 text-foreground-muted">
                        {formatMinorCurrency(tx.platform_fee_minor, tx.currency)} (
                        {tx.platform_commission_percent}%)
                      </td>
                      <td className="px-4 py-3.5 font-bold text-accent">
                        {formatMinorCurrency(tx.author_net_minor, tx.currency)}
                      </td>
                      <td className="px-4 py-3.5 capitalize">{tx.status}</td>
                      <td className="px-5 py-3.5 text-right text-foreground-muted">
                        {formatAuthorPostDate(tx.paid_at || tx.created_at || "")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {earningsQuery.data?.transactions && (
              <PaginationBar
                currentPage={earningsQuery.data.transactions.current_page}
                lastPage={earningsQuery.data.transactions.last_page}
                total={earningsQuery.data.transactions.total}
                from={earningsQuery.data.transactions.from}
                to={earningsQuery.data.transactions.to}
                onPageChange={setTxPage}
                disabled={earningsQuery.isFetching}
                itemLabel="transactions"
              />
            )}
          </>
        )}
      </DocsPanel>
    </div>
  );
}
