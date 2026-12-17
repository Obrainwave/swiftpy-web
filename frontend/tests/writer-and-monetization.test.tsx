import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    writable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, String(value)),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size;
      },
    },
  });
}

import useAuthStore from "../app/auth/stores/auth.store";
import MonetizationClient from "../app/admin/monetization/MonetizationClient";
import { AuthorPublishModal } from "../app/author/posts/components/AuthorPublishModal";
import { AuthorWriterClient } from "../app/author/posts/components/AuthorWriterClient";
import BlogPostDetail from "../app/blog/components/BlogPostDetail";
import type { BlogPost } from "../app/blog/data/posts";

let activeRoot: Root | null = null;
let activeContainer: HTMLDivElement | null = null;

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

async function renderWithQuery(
  queryClient: QueryClient,
  element: ReactElement,
): Promise<void> {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = document.createElement("div");
  document.body.appendChild(activeContainer);
  activeRoot = createRoot(activeContainer);
  await act(async () => {
    activeRoot?.render(
      <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>,
    );
  });
}

afterEach(async () => {
  useAuthStore.getState().clearAuth();
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = null;
});

describe("Author Editorial Flow, Paystack Subscriptions & Monetization UI", () => {
  it("renders Publish Modal options, Turn on paid subscriptions flow, and dynamic CTA", async () => {
    const queryClient = createTestQueryClient();
    let visibility: "everyone" | "subscribers" | "paid_subscribers" = "everyone";
    let commentPolicy: "everyone" | "subscribers" | "none" = "everyone";
    let paidEnabled = false;

    const renderModal = () =>
      renderWithQuery(
        queryClient,
        <AuthorPublishModal
          open
          onClose={() => { }}
          visibility={visibility}
          onVisibilityChange={(next) => {
            visibility = next;
          }}
          commentPolicy={commentPolicy}
          onCommentPolicyChange={(next) => {
            commentPolicy = next;
          }}
          paidSubscriptionsEnabled={paidEnabled}
          monetizationSettings={{
            monthly_price_minor: 500000,
            currency: "NGN",
            platform_commission_percent: 20,
            author_commission_percent: 80,
            is_paid_subscriptions_active: true,
          }}
          onEnablePaidSubscriptions={async () => {
            paidEnabled = true;
          }}
          enablingPaid={false}
          categoryId="1"
          onCategoryChange={() => { }}
          categoryOptions={[{ value: "1", label: "Engineering" }]}
          onPublish={async () => { }}
          isPublishing={false}
        />,
      );

    await renderModal();

    const text = document.body.textContent ?? "";
    assert.match(text, /Who can see your full post/);
    assert.match(text, /Who can comment/);
    assert.match(text, /Turn on paid subscriptions/);
    assert.match(text, /Send to everyone now/);

    // Click "Turn on paid subscriptions" to reveal pricing & commission terms
    const turnOnBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Turn on paid subscriptions"),
    );
    assert.ok(turnOnBtn);
    await act(async () => {
      turnOnBtn.click();
    });

    const termsText = document.body.textContent ?? "";
    assert.match(termsText, /₦5,000\/month/);
    assert.match(termsText, /80%/);
    assert.match(termsText, /20% platform commission/);

    // Switch visibility to subscribers and re-render to verify CTA label
    const subsBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Subscribers only"),
    );
    assert.ok(subsBtn);
    await act(async () => {
      subsBtn.click();
    });
    assert.equal(visibility, "subscribers");
    await renderModal();
    assert.match(document.body.textContent ?? "", /Send to subscribers now/);
  });

  it("renders Substack-style AuthorWriterClient with Title, Subtitle, Byline, Preview, Continue & Settings drawer", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["author-studio", "profile"], {
      id: 1,
      user_id: 21,
      name: "Akeem Salau",
      display_name: "Akeem O. Salau",
      specialty: "Software Engineer",
      bio: "Bio",
      display_picture: null,
      is_verified: true,
      notify_comments: true,
      notify_followers: true,
      paid_subscriptions_enabled: false,
    });
    queryClient.setQueryData(["author-studio", "categories"], [
      { id: 1, name: "Engineering", slug: "engineering", parent_id: null, sort_order: 0, is_active: true },
    ]);
    queryClient.setQueryData(["author-studio", "tags", ""], []);
    queryClient.setQueryData(["author-studio", "subscribers", "all", "all", 1, 1], {
      author: { id: 1, user_id: 21, free_subscriptions_enabled: true, paid_subscriptions_enabled: false },
      settings: {
        monthly_price_minor: 500000,
        currency: "NGN",
        platform_commission_percent: 20,
        author_commission_percent: 80,
        is_paid_subscriptions_active: true,
      },
      summary: {
        active_subscribers_count: 5,
        free_subscribers_count: 5,
        paid_subscribers_count: 0,
        gross_revenue_minor: 0,
        platform_fee_minor: 0,
        author_net_minor: 0,
        successful_transactions_count: 0,
      },
      subscribers: { data: [], current_page: 1, last_page: 1, total: 0, per_page: 1, has_more_pages: false, has_previous_page: false, from: 0, to: 0 },
    });

    await renderWithQuery(
      queryClient,
      <AuthorWriterClient mode="create" />,
    );

    const titleInput = document.querySelector<HTMLTextAreaElement>(
      "textarea[aria-label='Post title']",
    );
    const subtitleInput = document.querySelector<HTMLInputElement>(
      "input[aria-label='Post subtitle']",
    );
    assert.ok(titleInput);
    assert.ok(subtitleInput);
    assert.match(document.body.textContent ?? "", /Akeem O\. Salau/);
    assert.match(document.body.textContent ?? "", /Preview/);
    assert.match(document.body.textContent ?? "", /Continue/);
    assert.match(document.body.textContent ?? "", /Settings/);

    const settingsBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Settings"),
    );
    assert.ok(settingsBtn);
    await act(async () => {
      settingsBtn.click();
    });
    assert.match(document.body.textContent ?? "", /Post Settings/);
    assert.match(document.body.textContent ?? "", /Tags \(up to 5\)/);
  });

  it("renders BlogPostDetail paywall gate for locked paid posts and enforces disabled comment policy", async () => {
    useAuthStore.getState().setSession(
      {
        id: 500,
        name: "Reader One",
        email: "reader@example.com",
        username: "reader1",
        is_admin: false,
        is_author: false,
        account_type: "user"
      },
      "access-token",
      "refresh-token",
    );

    const lockedPost: BlogPost = {
      id: 99,
      slug: "paid-deep-dive",
      title: "Paid Deep Dive",
      subtitle: "How SwiftPY handles async billing",
      excerpt: "Preview excerpt only",
      category: "Architecture",
      categorySlug: "architecture",
      tags: ["Paystack"],
      readingTime: "8 mins",
      coverStyle: "architecture",
      content: "",
      author: { id: 21, name: "Akeem O. Salau" },
      visibility: "paid_subscribers",
      commentPolicy: "none",
      isLocked: true,
      requiredTier: "paid",
      canComment: false,
      comments: [],
      subscriptionOffer: {
        monthly_price_minor: 500000,
        currency: "NGN",
        author_commission_percent: 80,
        platform_commission_percent: 20,
        is_paid_subscriptions_active: true,
        free_subscriptions_enabled: true,
        paid_subscriptions_enabled: true,
      },
      createdAt: "2026-12-13T00:00:00Z",
    };

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["public-blog", "post", "paid-deep-dive"], lockedPost);
    queryClient.setQueryData(["public-blog", "posts", "", ""], [lockedPost]);
    queryClient.setQueryData(["public-blog", "categories", "top", 5], []);

    await renderWithQuery(queryClient, <BlogPostDetail slug="paid-deep-dive" />);

    const pageText = document.body.textContent ?? "";
    assert.match(pageText, /How SwiftPY handles async billing/);
    assert.match(pageText, /This post is for paid subscribers only/);
    assert.match(pageText, /Subscribe for ₦5,000\/mo/);
    assert.match(pageText, /Comments have been turned off for this post/);
    assert.equal(document.querySelector("textarea[placeholder='Share your thoughts...']"), null);
  });

  it("renders Admin MonetizationClient with live commission split preview", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["admin-monetization", "settings"], {
      id: 1,
      monthly_price_minor: 500000,
      currency: "NGN",
      platform_commission_percent: 20,
      author_commission_percent: 80,
      paystack_plan_code: "PLN_test_001",
      is_paid_subscriptions_active: true,
      paystack_configured: true,
    });
    queryClient.setQueryData(["admin-monetization", "summary"], {
      gross_revenue_minor: 2000000,
      platform_commission_minor: 400000,
      author_earnings_minor: 1600000,
      active_paid_subscriptions: 4,
      active_free_subscriptions: 12,
      cancelled_paid_subscriptions: 0,
      paid_enabled_authors: 2,
      successful_transactions_count: 4,
      settings: {
        monthly_price_minor: 500000,
        currency: "NGN",
        platform_commission_percent: 20,
        author_commission_percent: 80,
        is_paid_subscriptions_active: true,
      },
    });
    queryClient.setQueryData(
      ["admin-monetization", "transactions", "all", 1, 20],
      { data: [], current_page: 1, last_page: 1, total: 0, per_page: 20, has_more_pages: false, has_previous_page: false, from: 0, to: 0 },
    );
    queryClient.setQueryData(
      ["admin-monetization", "subscriptions", "all", "all", 1, 20],
      { data: [], current_page: 1, last_page: 1, total: 0, per_page: 20, has_more_pages: false, has_previous_page: false, from: 0, to: 0 },
    );

    await renderWithQuery(queryClient, <MonetizationClient />);

    const pageText = document.body.textContent ?? "";
    assert.match(pageText, /Subscription Pricing & Commissions/);
    assert.match(pageText, /₦20,000/);
    assert.match(pageText, /₦4,000/);
    assert.match(pageText, /₦16,000/);
    assert.match(pageText, /Paystack Plan: PLN_test_001/);
    assert.match(pageText, /Platform receives ₦1,000 \(20%\)/);
    assert.match(pageText, /Author earns ₦4,000 \(80%\)/);
  });
});
