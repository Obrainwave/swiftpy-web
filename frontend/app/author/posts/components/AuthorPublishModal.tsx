"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  DollarSign,
  Globe,
  Loader2,
  Mail,
  MessageSquareOff,
  Users,
  X,
} from "lucide-react";
import { SearchableGroupedSelect } from "@/app/components/form/SearchableGroupedSelect";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { formatMinorCurrency } from "@/lib/money";
import type { GroupedSelectOption } from "@/lib/form/grouped-select";
import type {
  PostCommentPolicy,
  PostVisibility,
  SubscriptionSettingsInfo,
} from "../../types/author-dashboard.type";
import { DocsError } from "../../components/AuthorUi";

interface AuthorPublishModalProps {
  open: boolean;
  onClose: () => void;
  visibility: PostVisibility;
  onVisibilityChange: (next: PostVisibility) => void;
  commentPolicy: PostCommentPolicy;
  onCommentPolicyChange: (next: PostCommentPolicy) => void;
  paidSubscriptionsEnabled: boolean;
  monetizationSettings?: SubscriptionSettingsInfo | null;
  onEnablePaidSubscriptions: () => Promise<void>;
  enablingPaid: boolean;
  enablePaidError?: unknown;
  categoryId: string;
  onCategoryChange: (next: string) => void;
  categoryOptions: GroupedSelectOption[];
  alreadyEmailed?: boolean;
  onPublish: (options: {
    visibility: PostVisibility;
    commentPolicy: PostCommentPolicy;
    scheduleForLater: boolean;
    scheduledAt: string | null;
    sendEmail: boolean;
    categoryId: string;
  }) => Promise<void>;
  isPublishing: boolean;
  publishError?: unknown;
}

function RadioDot({
  checked,
  disabled,
}: {
  checked: boolean;
  disabled?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
        disabled
          ? "border-border bg-background-alt"
          : checked
            ? "border-primary bg-primary"
            : "border-border bg-surface"
      }`}
    >
      {checked && !disabled && (
        <span className="h-2 w-2 rounded-full bg-white" />
      )}
    </span>
  );
}

export function AuthorPublishModal({
  open,
  onClose,
  visibility,
  onVisibilityChange,
  commentPolicy,
  onCommentPolicyChange,
  paidSubscriptionsEnabled,
  monetizationSettings,
  onEnablePaidSubscriptions,
  enablingPaid,
  enablePaidError,
  categoryId,
  onCategoryChange,
  categoryOptions,
  alreadyEmailed = false,
  onPublish,
  isPublishing,
  publishError,
}: AuthorPublishModalProps) {
  const [confirmEnablePaid, setConfirmEnablePaid] = useState(false);
  const [scheduleForLater, setScheduleForLater] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPublishing) {
        setLocalError("");
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, isPublishing]);

  if (!open) return null;

  const formattedMonthlyPrice = formatMinorCurrency(
    monetizationSettings?.monthly_price_minor ?? 500000,
    monetizationSettings?.currency ?? "NGN",
  );
  const authorPct = monetizationSettings?.author_commission_percent ?? 80;
  const platformPct = monetizationSettings?.platform_commission_percent ?? 20;
  const globalPaidActive =
    monetizationSettings?.is_paid_subscriptions_active ?? true;

  const ctaLabel = scheduleForLater
    ? "Schedule post"
    : visibility === "subscribers"
      ? "Send to subscribers now"
      : visibility === "paid_subscribers"
        ? "Send to paid subscribers now"
        : "Send to everyone now";

  const handleSubmit = async () => {
    setLocalError("");
    if (!categoryId) {
      setLocalError("Please choose a category before publishing.");
      return;
    }
    if (scheduleForLater && !scheduledAt) {
      setLocalError("Please choose a future date and time to schedule this post.");
      return;
    }
    if (visibility === "paid_subscribers" && !paidSubscriptionsEnabled) {
      setLocalError("Turn on paid subscriptions before publishing a paid-only post.");
      return;
    }

    await onPublish({
      visibility,
      commentPolicy,
      scheduleForLater,
      scheduledAt: scheduleForLater
        ? new Date(scheduledAt).toISOString()
        : null,
      sendEmail: !scheduleForLater && !alreadyEmailed ? sendEmail : false,
      categoryId,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPublishing) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-modal-title"
        className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <header className="flex items-center justify-between px-6 py-4">
          <h2
            id="publish-modal-title"
            className="text-base font-bold text-foreground"
          >
            Publish
          </h2>
          <button
            type="button"
            disabled={isPublishing}
            onClick={onClose}
            aria-label="Close publish dialog"
            className="rounded-lg p-1.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-5">
          {(publishError || localError || enablePaidError) ? (
            <DocsError
              error={publishError || enablePaidError}
              fallback={localError || "Unable to complete publishing."}
            />
          ) : null}

          <div className="rounded-xl border border-border bg-surface p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Who can see your full post
            </h3>
            <div className="mt-3 space-y-3">
              <button
                type="button"
                onClick={() => onVisibilityChange("everyone")}
                className="flex w-full items-start justify-between gap-3 rounded-lg p-1.5 text-left transition hover:bg-background-alt/70"
              >
                <span className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      Everyone
                    </span>
                    <span className="block text-xs text-foreground-muted">
                      Anyone who visits
                    </span>
                  </span>
                </span>
                <RadioDot checked={visibility === "everyone"} />
              </button>

              <button
                type="button"
                onClick={() => onVisibilityChange("subscribers")}
                className="flex w-full items-start justify-between gap-3 rounded-lg p-1.5 text-left transition hover:bg-background-alt/70"
              >
                <span className="flex items-start gap-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      Subscribers only
                    </span>
                    <span className="block text-xs text-foreground-muted">
                      Anyone who is subscribed to you, free or paid
                    </span>
                  </span>
                </span>
                <RadioDot checked={visibility === "subscribers"} />
              </button>

              <div className="rounded-lg p-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-1 items-start gap-3">
                    <DollarSign
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        paidSubscriptionsEnabled
                          ? "text-foreground"
                          : "text-foreground-muted/50"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={!paidSubscriptionsEnabled}
                        onClick={() => {
                          if (paidSubscriptionsEnabled) {
                            onVisibilityChange("paid_subscribers");
                          }
                        }}
                        className={`block text-left text-sm font-medium ${
                          paidSubscriptionsEnabled
                            ? "cursor-pointer text-foreground"
                            : "cursor-default text-foreground-muted/60"
                        }`}
                      >
                        Paid subscribers only
                      </button>
                      {!paidSubscriptionsEnabled && (
                        <button
                          type="button"
                          onClick={() => setConfirmEnablePaid((prev) => !prev)}
                          className="mt-0.5 block text-xs font-semibold text-foreground underline decoration-foreground/60 underline-offset-2 transition hover:text-primary"
                        >
                          Turn on paid subscriptions
                        </button>
                      )}
                      <span
                        className={`mt-0.5 block text-xs ${
                          paidSubscriptionsEnabled
                            ? "text-foreground-muted"
                            : "text-foreground-muted/60"
                        }`}
                      >
                        Anyone who has a paid subscription to you (
                        {formattedMonthlyPrice}/mo)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Select paid subscribers only"
                    disabled={!paidSubscriptionsEnabled}
                    onClick={() => {
                      if (paidSubscriptionsEnabled) {
                        onVisibilityChange("paid_subscribers");
                      }
                    }}
                  >
                    <RadioDot
                      checked={visibility === "paid_subscribers"}
                      disabled={!paidSubscriptionsEnabled}
                    />
                  </button>
                </div>

                {confirmEnablePaid && !paidSubscriptionsEnabled && (
                  <div className="mt-3 rounded-xl border border-border bg-background-alt p-3.5 text-xs">
                    {!globalPaidActive ? (
                      <p className="text-foreground-muted">
                        Paid subscriptions are currently paused by the platform administrator.
                      </p>
                    ) : (
                      <>
                        <p className="font-semibold text-foreground">
                          Monthly Paid Subscriptions via Paystack
                        </p>
                        <p className="mt-1 text-foreground-muted">
                          Subscribers pay{" "}
                          <strong className="text-foreground">
                            {formattedMonthlyPrice}/month
                          </strong>
                          . You receive{" "}
                          <strong className="text-foreground">
                            {authorPct}%
                          </strong>{" "}
                          per payment ({platformPct}% platform commission).
                        </p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={enablingPaid}
                            onClick={async () => {
                              await onEnablePaidSubscriptions();
                              setConfirmEnablePaid(false);
                              onVisibilityChange("paid_subscribers");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
                          >
                            {enablingPaid && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Enable paid subscriptions
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmEnablePaid(false)}
                            className="rounded-lg border border-border px-3 py-1.5 font-medium text-foreground-muted hover:bg-surface"
                          >
                            Cancel
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Who can comment
            </h3>
            <div className="mt-3 space-y-3">
              <button
                type="button"
                onClick={() => onCommentPolicyChange("everyone")}
                className="flex w-full items-start justify-between gap-3 rounded-lg p-1.5 text-left transition hover:bg-background-alt/70"
              >
                <span className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      Everyone
                    </span>
                    <span className="block text-xs text-foreground-muted">
                      Anyone who can read this post
                    </span>
                  </span>
                </span>
                <RadioDot checked={commentPolicy === "everyone"} />
              </button>

              <button
                type="button"
                onClick={() => onCommentPolicyChange("subscribers")}
                className="flex w-full items-start justify-between gap-3 rounded-lg p-1.5 text-left transition hover:bg-background-alt/70"
              >
                <span className="flex items-start gap-3">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      Subscribers only
                    </span>
                    <span className="block text-xs text-foreground-muted">
                      Anyone who is subscribed to you
                    </span>
                  </span>
                </span>
                <RadioDot checked={commentPolicy === "subscribers"} />
              </button>

              <button
                type="button"
                onClick={() => onCommentPolicyChange("none")}
                className="flex w-full items-start justify-between gap-3 rounded-lg p-1.5 text-left transition hover:bg-background-alt/70"
              >
                <span className="flex items-start gap-3">
                  <MessageSquareOff className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                  <span>
                    <span className="block text-sm font-medium text-foreground">
                      No one (disable comments)
                    </span>
                  </span>
                </span>
                <RadioDot checked={commentPolicy === "none"} />
              </button>
            </div>
          </div>

          {!categoryId && (
            <div className="rounded-xl border border-border bg-background-alt/60 p-4">
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                Select Category before publishing{" "}
                <span className="text-primary">*</span>
              </label>
              <SearchableGroupedSelect
                options={categoryOptions}
                value={categoryId}
                onChange={onCategoryChange}
                placeholder="Choose post category"
              />
            </div>
          )}

          <div className="space-y-2.5 rounded-xl border border-border bg-background-alt/50 px-4 py-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <CalendarClock className="h-3.5 w-3.5 text-foreground-muted" />
                Schedule for later
              </span>
              <input
                type="checkbox"
                checked={scheduleForLater}
                onChange={(event) => setScheduleForLater(event.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
            </label>

            {scheduleForLater && (
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
              />
            )}

            {!scheduleForLater && !alreadyEmailed && (
              <label className="flex cursor-pointer items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="flex items-center gap-2 font-medium text-foreground">
                  <Mail className="h-3.5 w-3.5 text-foreground-muted" />
                  Send email notification to subscribers
                </span>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(event) => setSendEmail(event.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary"
                />
              </label>
            )}
          </div>
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2.5 border-t border-border bg-background-alt/40 px-6 py-4">
          <button
            type="button"
            disabled={isPublishing}
            onClick={onClose}
            className="rounded-lg border border-border bg-background-alt px-4 py-2 text-sm font-medium text-foreground transition hover:bg-surface disabled:opacity-50"
          >
            Cancel
          </button>
          <GradientButton
            type="button"
            size="md"
            rounded="md"
            disabled={isPublishing}
            onClick={() => void handleSubmit()}
          >
            {isPublishing ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Publishing...
              </span>
            ) : (
              ctaLabel
            )}
          </GradientButton>
        </footer>
      </section>
    </div>
  );
}
