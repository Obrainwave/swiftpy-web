"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Crown,
  Globe,
  Loader2,
  UserCheck,
  UserRound,
} from "lucide-react";
import useAuthStore from "@/app/auth/stores/auth.store";
import { getApiErrorMessage } from "@/app/api/error";
import { GradientButton } from "@/app/components/utils/GradientButton";
import {
  FacebookIcon,
  GithubIcon2,
  TwitterIcon,
} from "@/app/components/utils/Icons";
import { formatMinorCurrency } from "@/lib/money";
import type { BlogAuthor } from "../data/posts";
import { useReaderSubscriptionMutations } from "../hooks/useBlog";
import type {
  PublicSubscriptionOfferDto,
  PublicViewerSubscriptionDto,
} from "../types/blog.type";

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52c0-.84-.69-1.52-1.55-1.52ZM7.93 18.75H4.97V9.2h2.96v9.55ZM6.45 7.9a1.72 1.72 0 1 1 0-3.44 1.72 1.72 0 0 1 0 3.44Zm12.3 10.85h-2.96v-4.64c0-1.1-.02-2.52-1.54-2.52-1.54 0-1.77 1.2-1.77 2.44v4.72H9.52V9.2h2.84v1.3h.04a3.11 3.11 0 0 1 2.8-1.54c3 0 3.55 1.97 3.55 4.53v5.26Z" />
    </svg>
  );
}

interface AuthorSectionProps {
  author: BlogAuthor;
  postSlug?: string;
  viewerSubscription?: PublicViewerSubscriptionDto | null;
  subscriptionOffer?: PublicSubscriptionOfferDto | null;
}

export default function AuthorSection({
  author,
  postSlug,
  viewerSubscription,
  subscriptionOffer,
}: AuthorSectionProps) {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [actionError, setActionError] = useState("");

  const { subscribeFree, initializePaid, cancelSubscription } =
    useReaderSubscriptionMutations();

  const socials = [
    { label: "GitHub", url: author.socials?.github, icon: GithubIcon2 },
    { label: "LinkedIn", url: author.socials?.linkedin, icon: LinkedInIcon },
    { label: "Facebook", url: author.socials?.facebook, icon: FacebookIcon },
    { label: "Twitter", url: author.socials?.twitter, icon: TwitterIcon },
    { label: "Website", url: author.socials?.website, icon: Globe },
  ].filter((social): social is typeof social & { url: string } =>
    Boolean(social.url),
  );

  const authorUserId = author.id;
  const isOwnProfile = Boolean(user?.id && authorUserId && user.id === authorUserId);
  const returnPath = postSlug ? `/blog/${encodeURIComponent(postSlug)}` : "/blog";
  const loginHref = `/auth/login?returnTo=${encodeURIComponent(returnPath)}`;

  const paidOfferEnabled = Boolean(
    subscriptionOffer?.paid_subscriptions_enabled &&
      subscriptionOffer?.is_paid_subscriptions_active,
  );
  const freeOfferEnabled = Boolean(
    subscriptionOffer?.free_subscriptions_enabled ?? true,
  );
  const monthlyPriceFormatted = formatMinorCurrency(
    subscriptionOffer?.monthly_price_minor ?? 500000,
    subscriptionOffer?.currency ?? "NGN",
  );

  const subTier = viewerSubscription?.tier;
  const subStatus = viewerSubscription?.status;
  const isActivePaid = subTier === "paid" && subStatus === "active";
  const isCancelledPaidWithAccess =
    subTier === "paid" &&
    subStatus === "cancelled" &&
    Boolean(viewerSubscription?.current_period_end) &&
    new Date(viewerSubscription?.current_period_end || 0) > new Date();
  const isActiveFree = subTier === "free" && subStatus === "active";

  const handleSubscribeFree = async () => {
    if (!authorUserId) return;
    setActionError("");
    try {
      await subscribeFree.mutateAsync(authorUserId);
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Unable to subscribe right now."));
    }
  };

  const handleSubscribePaid = async () => {
    if (!authorUserId) return;
    setActionError("");
    try {
      const res = await initializePaid.mutateAsync({
        authorUserId,
        returnTo: returnPath,
      });
      if (res.authorization_url && typeof window !== "undefined") {
        window.location.assign(res.authorization_url);
      }
    } catch (err) {
      setActionError(
        getApiErrorMessage(err, "Unable to start Paystack checkout."),
      );
    }
  };

  const handleCancel = async () => {
    if (!viewerSubscription?.id) return;
    setActionError("");
    try {
      await cancelSubscription.mutateAsync(viewerSubscription.id);
    } catch (err) {
      setActionError(
        getApiErrorMessage(err, "Unable to cancel subscription."),
      );
    }
  };

  return (
    <section
      aria-labelledby="author-heading"
      className="mt-10 rounded-xl border border-border bg-background-alt p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="author-heading"
          className="text-xl font-bold tracking-tight text-foreground"
        >
          About the author
        </h2>

        {authorUserId && subscriptionOffer && !isOwnProfile && (
          <div className="flex flex-wrap items-center gap-2">
            {!isAuthenticated ? (
              <>
                {freeOfferEnabled && (
                  <Link
                    href={loginHref}
                    className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:text-primary"
                  >
                    Subscribe Free
                  </Link>
                )}
                {paidOfferEnabled && (
                  <GradientButton size="sm" rounded="md" href={loginHref}>
                    Subscribe {monthlyPriceFormatted}/mo
                  </GradientButton>
                )}
              </>
            ) : isActivePaid ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">
                  <Crown className="h-3.5 w-3.5" />
                  Paid Subscriber
                </span>
                <button
                  type="button"
                  disabled={cancelSubscription.isPending}
                  onClick={() => void handleCancel()}
                  className="rounded-lg border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground-muted transition hover:text-foreground disabled:opacity-60"
                >
                  {cancelSubscription.isPending
                    ? "Cancelling..."
                    : "Cancel renewal"}
                </button>
              </div>
            ) : isCancelledPaidWithAccess ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                Paid access until{" "}
                {new Date(
                  viewerSubscription?.current_period_end || "",
                ).toLocaleDateString()}
              </span>
            ) : isActiveFree ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground">
                  <UserCheck className="h-3.5 w-3.5 text-accent" />
                  Subscribed (Free)
                </span>
                {paidOfferEnabled && (
                  <GradientButton
                    type="button"
                    size="sm"
                    rounded="md"
                    disabled={initializePaid.isPending}
                    onClick={() => void handleSubscribePaid()}
                  >
                    {initializePaid.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      `Upgrade (${monthlyPriceFormatted}/mo)`
                    )}
                  </GradientButton>
                )}
                <button
                  type="button"
                  disabled={cancelSubscription.isPending}
                  onClick={() => void handleCancel()}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted hover:text-foreground disabled:opacity-60"
                >
                  Unsubscribe
                </button>
              </div>
            ) : (
              <>
                {freeOfferEnabled && (
                  <button
                    type="button"
                    disabled={subscribeFree.isPending}
                    onClick={() => void handleSubscribeFree()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:text-primary disabled:opacity-60"
                  >
                    {subscribeFree.isPending && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Subscribe Free
                  </button>
                )}
                {paidOfferEnabled && (
                  <GradientButton
                    type="button"
                    size="sm"
                    rounded="md"
                    disabled={initializePaid.isPending}
                    onClick={() => void handleSubscribePaid()}
                  >
                    {initializePaid.isPending ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Redirecting...
                      </span>
                    ) : (
                      `Subscribe ${monthlyPriceFormatted}/mo`
                    )}
                  </GradientButton>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {actionError && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400"
        >
          {actionError}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start">
        {author.image ? (
          <Image
            src={author.image}
            alt={author.name}
            width={80}
            height={80}
            unoptimized
            className="h-20 w-20 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <UserRound className="h-10 w-10" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{author.name}</h3>
          {author.title && (
            <p className="mt-1 text-sm font-medium text-primary">
              {author.title}
            </p>
          )}
          {author.about && (
            <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
              {author.about}
            </p>
          )}
          {socials.length > 0 && (
            <ul
              aria-label={`${author.name} social links`}
              className="mt-4 flex flex-wrap gap-2"
            >
              {socials.map(({ label, url, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${author.name}: ${label}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
