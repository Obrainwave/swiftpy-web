import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import useAuthStore from "../app/auth/stores/auth.store";
import { getPostLoginRedirectPath } from "../app/auth/utils/user";
import type { BlogPost } from "../app/blog/data/posts";
import { BlogSection } from "../app/components/home/BlogSection";
import { ThemeProvider } from "../app/components/utils/ThemeProvider";
import { Header } from "../app/layouts/Header";

if (typeof globalThis.localStorage === "undefined") {
  const store = new Map<string, string>();
  const storageStub = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    writable: true,
    value: storageStub,
  });
}

if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => { },
      removeListener: () => { },
      addEventListener: () => { },
      removeEventListener: () => { },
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

async function renderElement(element: ReactElement): Promise<void> {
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
    activeRoot?.render(element);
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
  useAuthStore.setState({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    isInitialized: true,
  });
});

describe("Header Sign In + Gradient Get Started, redirects, and Homepage BlogSection", () => {
  it("renders Sign In beside gradient Get Started button when unauthenticated", async () => {
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isInitialized: true,
    });

    await renderElement(
      <ThemeProvider>
        <Header />
      </ThemeProvider>,
    );

    const signInLink = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.trim() === "Sign In",
    );
    const getStartedLink = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.trim() === "Get Started",
    );

    assert.ok(signInLink);
    assert.equal(signInLink.getAttribute("href"), "/auth/login");
    assert.ok(getStartedLink);
    assert.equal(getStartedLink.getAttribute("href"), "/guide");
    assert.match(getStartedLink.className, /bg-gradient-to-r/);
    assert.match(getStartedLink.className, /from-primary/);
    assert.match(getStartedLink.className, /to-secondary/);
  });

  it("renders Dashboard shortcut linking to /author for authenticated authors and routes roles accurately", async () => {
    useAuthStore.setState({
      user: {
        id: 12,
        name: "Ada Lovelace",
        email: "ada@swiftpy.dev",
        is_admin: false,
        is_author: true,
        account_type: "author"
      },
      isAuthenticated: true,
      isInitialized: true,
    });

    assert.equal(
      getPostLoginRedirectPath({
        id: 1,
        name: "Admin",
        email: "a@b.c",
        is_admin: true,
        is_author: true,
        account_type: "admin"
      }),
      "/admin",
    );
    assert.equal(
      getPostLoginRedirectPath({
        id: 2,
        name: "Writer",
        email: "w@b.c",
        is_admin: false,
        is_author: true,
        account_type: "author"
      }),
      "/author",
    );
    assert.equal(
      getPostLoginRedirectPath({
        id: 3,
        name: "Reader",
        email: "r@b.c",
        is_admin: false,
        is_author: false,
        account_type: "user"
      }),
      "/",
    );

    await renderElement(
      <ThemeProvider>
        <Header />
      </ThemeProvider>,
    );

    const dashboardLink = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent?.trim() === "Dashboard",
    );
    assert.ok(dashboardLink);
    assert.equal(dashboardLink.getAttribute("href"), "/author");
  });

  it("renders 10 recent blog posts on Homepage BlogSection", async () => {
    const recentPosts: BlogPost[] = Array.from({ length: 10 }, (_, idx) => ({
      id: idx + 1,
      slug: `recent-post-${idx + 1}`,
      title: `Recent Engineering Article ${idx + 1}`,
      excerpt: `Article summary number ${idx + 1}.`,
      category: "Engineering",
      categorySlug: "engineering",
      tags: ["Python"],
      readingTime: "4 mins",
      coverStyle: "architecture",
      thumbnail: `/images/thumb-${idx + 1}.webp`,
      content: "Markdown body",
      author: {
        id: 5,
        name: "Akeem O. Salau",
        isVerified: idx === 0,
      },
      publishedAt: "2026-12-12T10:00:00Z",
      createdAt: "2026-12-12T10:00:00Z",
      likesCount: 25 + idx,
      commentsCount: 5 + idx,
    }));

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(
      ["public-blog", "posts", "recent", 10],
      recentPosts,
    );

    await renderElement(
      <QueryClientProvider client={queryClient}>
        <BlogSection />
      </QueryClientProvider>,
    );

    const text = document.body.textContent ?? "";
    for (let i = 1; i <= 10; i++) {
      assert.match(text, new RegExp(`Recent Engineering Article ${i}`));
    }
    assert.ok(document.querySelector("[aria-label='Verified author']"));
    const grid = document.querySelector(
      "#latest-blog .grid.grid-cols-1.gap-6.md\\:grid-cols-2.lg\\:grid-cols-3",
    );
    assert.ok(grid, "Expected uniform 3-column Jobs-style grid in BlogSection");
    assert.equal(grid.children.length, 10);
    assert.equal(
      document.querySelector("#latest-blog .lg\\:grid-cols-5"),
      null,
      "Expected no separate wide leadPost card layout",
    );
    const thumbnails = Array.from(
      document.querySelectorAll("#latest-blog img"),
    ).map((img) => img.getAttribute("src"));
    assert.equal(thumbnails.length, 10);
    assert.equal(thumbnails[0], "/images/thumb-1.webp");
    const viewAll = Array.from(document.querySelectorAll("a")).find((a) =>
      a.textContent?.includes("View all articles"),
    );
    assert.ok(viewAll);
    assert.equal(viewAll.getAttribute("href"), "/blog");
  });
});
