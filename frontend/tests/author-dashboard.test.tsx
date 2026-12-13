import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import AuthorDashboardClient from "../app/author/AuthorDashboardClient";
import { AuthorHeader } from "../app/author/components/AuthorHeader";
import { AuthorSidebar } from "../app/author/components/AuthorSidebar";
import type { AuthorDashboardOverview } from "../app/author/types/author-dashboard.type";
import { ThemeProvider } from "../app/components/utils/ThemeProvider";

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

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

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
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = null;
});

describe("AuthorDashboardClient UI", () => {
  it("renders author hero banner, 4 KPI stats, status tabs, and view/edit post actions", async () => {
    const overview: AuthorDashboardOverview = {
      author: {
        id: 1,
        user_id: 21,
        name: "Akeem Salau",
        display_name: "Akeem O. Salau",
        specialty: "Software Engineer | Entrepreneur | Tech Writer",
        bio: "Building innovative solutions with Python, SwiftPY and AI.",
        display_picture: null,
        is_verified: true,
        notify_comments: true,
        notify_followers: true,
        github_url: "https://github.com/swiftpy",
        linkedin_url: "https://linkedin.com/in/swiftpy",
        twitter_url: null,
        website_url: "https://swiftpy.dev",
        youtube_url: null,
        facebook_url: null,
      },
      stats: {
        total_posts: 12,
        total_reads: 8500,
        total_likes: 742,
        total_bookmarks: 467,
        total_comments: 312,
        followers_count: 140,
        post_views: 12400,
      },
      counts: {
        all: 12,
        published: 10,
        draft: 3,
        scheduled: 1,
        archived: 0,
      },
      posts: {
        current_page: 1,
        per_page: 10,
        total: 3,
        last_page: 1,
        has_more_pages: false,
        has_previous_page: false,
        from: 1,
        to: 3,
        data: [
          {
            id: 101,
            title: "Introducing SwiftPY: A Modern Python Web Framework",
            slug: "introducing-swiftpy",
            blog_category_id: 1,
            author_id: 21,
            excerpt: "A fast, elegant framework for building web apps.",
            content: "Body",
            sort_order: 0,
            views: 8700,
            likes_count: 402,
            comments_count: 87,
            canonical_url: null,
            meta_title: null,
            meta_description: null,
            thumbnail: null,
            image: null,
            status: "published",
            published_at: "2026-12-08T00:00:00Z",
            created_at: "2026-12-08T00:00:00Z",
            updated_at: "2026-12-08T00:00:00Z",
          },
          {
            id: 102,
            title: "Getting Started with AI Agents in Python",
            slug: "getting-started-ai-agents",
            blog_category_id: 1,
            author_id: 21,
            excerpt: "Build intelligent agents with Python tools.",
            content: "Body",
            sort_order: 1,
            views: 5900,
            likes_count: 280,
            comments_count: 52,
            canonical_url: null,
            meta_title: null,
            meta_description: null,
            thumbnail: null,
            image: null,
            status: "scheduled",
            scheduled_at: "2026-12-20T09:00:00Z",
            created_at: "2026-12-01T00:00:00Z",
            updated_at: "2026-12-01T00:00:00Z",
          },
          {
            id: 103,
            title: "The Future of Web Development",
            slug: "future-of-web-dev",
            blog_category_id: 1,
            author_id: 21,
            excerpt: "Exploring upcoming trends in web development.",
            content: "Body",
            sort_order: 2,
            views: 3400,
            likes_count: 189,
            comments_count: 37,
            canonical_url: null,
            meta_title: null,
            meta_description: null,
            thumbnail: null,
            image: null,
            status: "draft",
            created_at: "2026-11-28T00:00:00Z",
            updated_at: "2026-11-28T00:00:00Z",
          },
        ],
      },
    };

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(
      ["author-studio", "dashboard", 1, 10, "", "all", "newest"],
      overview,
    );

    await renderWithQuery(queryClient, <AuthorDashboardClient />);

    const text = document.body.textContent ?? "";
    assert.match(text, /Akeem O\. Salau/);
    assert.ok(document.querySelector("[aria-label='Verified author']"));
    assert.match(text, /12/);
    assert.match(text, /8\.5K/);
    assert.match(text, /742/);
    assert.match(text, /467/);
    assert.match(text, /312/);
    assert.match(text, /12\.4K/);
    assert.match(text, /Total Comments/);
    assert.match(text, /Post Views/);
    assert.match(text, /All \(12\)/);
    assert.match(text, /Published \(10\)/);
    assert.match(text, /Drafts \(3\)/);
    assert.match(text, /Scheduled \(1\)/);

    const editProfileBtn = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.includes("Edit Profile"),
    );
    assert.equal(editProfileBtn?.getAttribute("href"), "/author/profile");

    const viewPublishedLink = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.includes("View Post"),
    );
    assert.equal(
      viewPublishedLink?.getAttribute("href"),
      "/blog/introducing-swiftpy",
    );

    const editDraftLinks = Array.from(document.querySelectorAll("a")).filter(
      (a) => a.textContent?.includes("Edit Post"),
    );
    assert.equal(editDraftLinks.length, 2);
  });

  it("renders gradient Write Post button in AuthorHeader and Write Post nav link in AuthorSidebar", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["author-studio", "profile"], {
      id: 1,
      user_id: 21,
      name: "Akeem Salau",
      display_name: "Akeem O. Salau",
      specialty: "Engineer",
      bio: "Bio",
      display_picture: null,
      is_verified: true,
      notify_comments: true,
      notify_followers: true,
      github_url: null,
      linkedin_url: null,
      twitter_url: null,
      website_url: null,
      youtube_url: null,
      facebook_url: null,
    });
    queryClient.setQueryData(["author-studio", "notifications", 8], []);
    queryClient.setQueryData(
      ["author-studio", "dashboard", 1, 10, "", "all", "newest"],
      {
        author: { id: 1, display_name: "Akeem O. Salau" },
        counts: { all: 12, published: 10, draft: 3, scheduled: 1, archived: 0 },
      },
    );

    await renderWithQuery(
      queryClient,
      <ThemeProvider>
        <AuthorSidebar isOpen={false} onClose={() => {}} />
        <AuthorHeader
          searchQuery=""
          onSearchChange={() => {}}
          onToggleSidebar={() => {}}
        />
      </ThemeProvider>,
    );

    const headerButton = Array.from(document.querySelectorAll("header a")).find(
      (a) => a.textContent?.includes("Write Post"),
    );
    assert.ok(headerButton);
    assert.equal(headerButton.getAttribute("href"), "/author/posts/create");
    assert.match(headerButton.className, /bg-gradient-to-r/);

    const sidebarNavLink = Array.from(
      document.querySelectorAll("aside nav a"),
    ).find((a) => a.textContent?.includes("Write Post"));
    assert.ok(sidebarNavLink);
    assert.equal(sidebarNavLink.getAttribute("href"), "/author/posts/create");
  });
});
