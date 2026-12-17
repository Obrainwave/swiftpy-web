import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import {
  buildPaginationRange,
  fetchAllPaginatedPages,
  normalizePaginatedResponse,
  type PaginatedResponse,
} from "../lib/api/pagination";
import { PaginationBar } from "../app/components/utils/PaginationBar";
import apiClient from "../app/api/interceptor";
import CategoriesClient from "../app/admin/blog/categories/CategoriesClient";
import PostsClient from "../app/admin/blog/posts/PostsClient";
import GroupsClient from "../app/admin/docs/groups/GroupsClient";
import ContentsClient from "../app/admin/docs/contents/ContentsClient";
import {
  getDocContentsApi,
  getDocContentsPageApi,
  getDocGroupsApi,
  getDocGroupsPageApi,
} from "../app/admin/docs/api/docs.api";
import useGroupStore from "../app/admin/docs/stores/group.store";
import useContentStore from "../app/admin/docs/stores/content.store";
import BlogListing from "../app/blog/components/BlogListing";
import type { BlogCategory, BlogPost } from "../app/admin/blog/types/blog.type";
import type {
  DocContent,
  DocGroup,
  DocVersion,
} from "../app/admin/docs/types/docs.type";
import type { BlogCategory as PublicBlogCategory } from "../app/blog/types/blog.type";
import type { BlogPost as PublicBlogPost } from "../app/blog/data/posts";

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  );
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function setNativeSelectValue(select: HTMLSelectElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    "value"
  );
  descriptor?.set?.call(select, value);
  select.dispatchEvent(new window.Event("change", { bubbles: true }));
}

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

function makeEnvelope<T>(
  items: T[],
  page: number,
  perPage: number,
  total: number
): PaginatedResponse<T> {
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const from = items.length > 0 ? (page - 1) * perPage + 1 : null;
  const to = items.length > 0 && from !== null ? from + items.length - 1 : null;
  return {
    data: items,
    current_page: page,
    per_page: perPage,
    total,
    last_page: lastPage,
    from,
    to,
    has_more_pages: page < lastPage,
    has_previous_page: page > 1,
  };
}

function makeAdminCategory(index: number): BlogCategory {
  return {
    id: index,
    name: `Category ${String(index).padStart(2, "0")}`,
    slug: `category-${index}`,
    description: `Description ${index}`,
    parent_id: null,
    sort_order: index,
    image: null,
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
  };
}

function makeAdminPost(index: number, status: BlogPost["status"] = "published"): BlogPost {
  return {
    id: index,
    blog_category_id: 1,
    author_id: 1,
    title: `Admin Article #${String(index).padStart(2, "0")}`,
    slug: `admin-article-${index}`,
    excerpt: `Excerpt ${index}`,
    content: `<p>Body ${index}</p>`,
    thumbnail: null,
    image: null,
    sort_order: index,
    views: index * 3,
    tags: [
      {
        id: 1,
        name: "SwiftPY",
        slug: "swiftpy",
        is_active: true,
        created_at: "2026-12-01T10:00:00Z",
        updated_at: "2026-12-01T10:00:00Z",
      },
    ],
    canonical_url: null,
    meta_title: null,
    meta_description: null,
    status,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    category: makeAdminCategory(1),
    author: { id: 1, name: "Jane" },
  };
}

function makePublicPost(index: number): PublicBlogPost {
  return {
    slug: `public-article-${index}`,
    title: `Public Article #${String(index).padStart(2, "0")}`,
    excerpt: `Summary for public article ${index}`,
    category: "Category 01",
    categorySlug: "category-1",
    tags: ["swiftpy"],
    readingTime: "3 min read",
    coverStyle: "routing",
    content: "",
    author: { name: "SwiftPY Team" },
    thumbnail: null,
    image: null,
    createdAt: "2026-12-01T10:00:00Z",
  };
}

function makeDocVersion(id: number, version = `1.${id}.0`): DocVersion {
  return {
    id,
    version,
    slug: `v-${version.replace(/\./g, "-")}`,
    description: null,
    sort_order: id,
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
  };
}

function makeDocGroup(
  index: number,
  overrides: Partial<DocGroup> = {}
): DocGroup {
  return {
    id: index,
    name: `Doc Group ${String(index).padStart(2, "0")}`,
    subtitle: `Subtitle ${index}`,
    slug: `doc-group-${index}`,
    doc_version_id: 1,
    parent_id: null,
    description: `Group description ${index}`,
    sort_order: index,
    icon: "book-open",
    image: null,
    example_link: null,
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    docs: [],
    ...overrides,
  };
}

function makeDocContent(
  index: number,
  overrides: Partial<DocContent> = {}
): DocContent {
  return {
    id: index,
    title: `Doc Page #${String(index).padStart(2, "0")}`,
    slug: `doc-page-${index}`,
    content: `<p>Body ${index}</p>`,
    doc_version_id: 1,
    doc_group_id: 1,
    sort_order: index,
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

describe("Pagination helpers & UI", () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  const originalAdapter = apiClient.defaults.adapter;

  before(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    apiClient.defaults.adapter = originalAdapter;
    useGroupStore.setState({ search: "", versionId: "all" });
    useContentStore.setState({ search: "", versionId: "all", groupId: "all" });
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.innerHTML = "";
  });

  async function renderComponent(element: ReactElement) {
    container.innerHTML = "";
    root = createRoot(container);
    await act(async () => {
      root?.render(element);
    });
  }

  describe("lib/api/pagination helpers", () => {
    it("normalizes both empty and populated plain arrays into PaginatedResponse", () => {
      const empty = normalizePaginatedResponse<string>([], 20);
      assert.deepEqual(empty, {
        data: [],
        current_page: 1,
        per_page: 20,
        total: 0,
        last_page: 1,
        from: null,
        to: null,
        has_more_pages: false,
        has_previous_page: false,
      });

      const nonEmpty = normalizePaginatedResponse(["a", "b"], 50);
      assert.equal(nonEmpty.total, 2);
      assert.equal(nonEmpty.per_page, 50);
      assert.equal(nonEmpty.from, 1);
      assert.equal(nonEmpty.to, 2);

      const alreadyPaged = makeEnvelope(["x"], 2, 20, 21);
      assert.equal(normalizePaginatedResponse(alreadyPaged, 20), alreadyPaged);
    });

    it("walks single and multi-page endpoints in fetchAllPaginatedPages", async () => {
      const singleCalls: number[] = [];
      const singleItems = await fetchAllPaginatedPages(async (page) => {
        singleCalls.push(page);
        return makeEnvelope(["only"], 1, 50, 1);
      }, 50);
      assert.deepEqual(singleCalls, [1]);
      assert.deepEqual(singleItems, ["only"]);

      const requestedPages: number[] = [];
      const merged = await fetchAllPaginatedPages(async (page) => {
        requestedPages.push(page);
        const byPage: Record<number, number[]> = {
          1: [1, 2],
          2: [3, 4],
          3: [5],
        };
        return makeEnvelope(byPage[page] ?? [], page, 2, 5);
      }, 2);
      assert.deepEqual(requestedPages, [1, 2, 3]);
      assert.deepEqual(merged, [1, 2, 3, 4, 5]);
    });

    it("builds compact pagination ranges with ellipsis for large page counts", () => {
      assert.deepEqual(buildPaginationRange(1, 1), [1]);
      assert.deepEqual(buildPaginationRange(2, 5), [1, 2, 3, 4, 5]);
      assert.deepEqual(buildPaginationRange(1, 12), [1, 2, "ellipsis", 12]);
      assert.deepEqual(buildPaginationRange(6, 12), [1, "ellipsis", 5, 6, 7, "ellipsis", 12]);
      assert.deepEqual(buildPaginationRange(12, 12), [1, "ellipsis", 11, 12]);
    });
  });

  describe("PaginationBar component", () => {
    it("renders range text, disables boundaries, and emits page clicks", async () => {
      const clickedPages: number[] = [];
      await renderComponent(
        <PaginationBar
          currentPage={2}
          lastPage={4}
          total={75}
          from={21}
          to={40}
          itemLabel="categories"
          onPageChange={(nextPage) => clickedPages.push(nextPage)}
        />
      );

      assert.match(document.body.textContent ?? "", /Showing 21–40 of 75 categories/);
      const activePageBtn = document.querySelector<HTMLButtonElement>("button[aria-current='page']");
      assert.equal(activePageBtn?.textContent?.trim(), "2");

      const page3Btn = Array.from(document.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "3"
      );
      assert.ok(page3Btn);
      await act(async () => {
        page3Btn.click();
      });
      assert.deepEqual(clickedPages, [3]);

      await renderComponent(
        <PaginationBar
          currentPage={1}
          lastPage={1}
          total={10}
          from={1}
          to={10}
          hideWhenSinglePage
          onPageChange={() => {}}
        />
      );
      assert.equal(document.querySelector("nav[aria-label='Pagination']"), null);
      assert.equal(document.body.textContent?.trim(), "");
    });
  });

  describe("Admin & Public blog pagination views", () => {
    it("paginates Admin CategoriesClient at 20 per page and resets to page 1 on search", async () => {
      const allCategories = Array.from({ length: 25 }, (_, i) => makeAdminCategory(i + 1));
      const page1 = allCategories.slice(0, 20);
      const page2 = allCategories.slice(20, 25);

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-blog", "categories"], allCategories);
      queryClient.setQueryData(
        ["admin-blog", "categories", "page", 1, 20, ""],
        makeEnvelope(page1, 1, 20, 25)
      );
      queryClient.setQueryData(
        ["admin-blog", "categories", "page", 2, 20, ""],
        makeEnvelope(page2, 2, 20, 25)
      );
      queryClient.setQueryData(
        ["admin-blog", "categories", "page", 1, 20, "25"],
        makeEnvelope([allCategories[24]], 1, 20, 1)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <CategoriesClient />
        </QueryClientProvider>
      );

      assert.match(document.body.textContent ?? "", /20 shown · 25 total/);
      assert.match(document.body.textContent ?? "", /Showing 1–20 of 25 categories/);
      assert.match(document.body.textContent ?? "", /Category 01/);
      assert.equal((document.body.textContent ?? "").includes("Category 25"), false);

      const nextButton = Array.from(document.querySelectorAll("button")).find((btn) =>
        btn.textContent?.trim().includes("Next")
      );
      assert.ok(nextButton);
      await act(async () => {
        nextButton.click();
      });

      assert.match(document.body.textContent ?? "", /5 shown · 25 total/);
      assert.match(document.body.textContent ?? "", /Showing 21–25 of 25 categories/);
      assert.match(document.body.textContent ?? "", /Category 25/);

      const searchInput = document.querySelector<HTMLInputElement>(
        "input[aria-label='Search blog categories']"
      );
      assert.ok(searchInput);
      await act(async () => {
        setNativeInputValue(searchInput, "25");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /Category 25/);
    });

    it("paginates Admin PostsClient at 20 per page and resets to page 1 on status change", async () => {
      const categories = [makeAdminCategory(1)];
      const allPosts = Array.from({ length: 24 }, (_, i) => makeAdminPost(i + 1));
      const draftPost = makeAdminPost(99, "draft");

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-blog", "categories"], categories);
      queryClient.setQueryData(["admin-blog", "authors"], [
        { id: 1, name: "Jane", email: "jane@swiftpy.net", status: "active" },
      ]);
      queryClient.setQueryData(["admin-blog", "posts"], allPosts);
      queryClient.setQueryData(
        ["admin-blog", "posts", "page", 1, 20, "", "all", "all"],
        makeEnvelope(allPosts.slice(0, 20), 1, 20, 24)
      );
      queryClient.setQueryData(
        ["admin-blog", "posts", "page", 2, 20, "", "all", "all"],
        makeEnvelope(allPosts.slice(20, 24), 2, 20, 24)
      );
      queryClient.setQueryData(
        ["admin-blog", "posts", "page", 1, 20, "", "draft", "all"],
        makeEnvelope([draftPost], 1, 20, 1)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <PostsClient />
        </QueryClientProvider>
      );

      assert.match(document.body.textContent ?? "", /20 shown · 24 total/);
      assert.match(document.body.textContent ?? "", /Showing 1–20 of 24 posts/);

      const page2Btn = Array.from(document.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "2"
      );
      assert.ok(page2Btn);
      await act(async () => {
        page2Btn.click();
      });

      assert.match(document.body.textContent ?? "", /Showing 21–24 of 24 posts/);
      assert.match(document.body.textContent ?? "", /Admin Article #24/);

      const statusSelect = document.querySelector<HTMLSelectElement>("select");
      assert.ok(statusSelect);
      await act(async () => {
        setNativeSelectValue(statusSelect, "draft");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /Admin Article #99/);
    });

    it("paginates public BlogListing at 50 per page and hides featured hero on page 2", async () => {
      const publicCategories: PublicBlogCategory[] = [
        {
          id: 1,
          name: "Category 01",
          slug: "category-1",
          parent_id: null,
          sort_order: 1,
          image: null,
        },
      ];
      const allPosts = Array.from({ length: 65 }, (_, i) => makePublicPost(i + 1));

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["public-blog", "categories"], publicCategories);
      queryClient.setQueryData(
        ["public-blog", "posts", "paginated", "", "", 1, 50],
        makeEnvelope(allPosts.slice(0, 50), 1, 50, 65)
      );
      queryClient.setQueryData(
        ["public-blog", "posts", "paginated", "", "", 2, 50],
        makeEnvelope(allPosts.slice(50, 65), 2, 50, 65)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <BlogListing />
        </QueryClientProvider>
      );

      assert.ok(document.querySelector("#featured-heading"));
      assert.match(document.body.textContent ?? "", /Showing 1–50 of 65 articles/);
      assert.match(document.body.textContent ?? "", /Public Article #01/);
      assert.equal((document.body.textContent ?? "").includes("Public Article #51"), false);

      const nextButton = Array.from(document.querySelectorAll("button")).find((btn) =>
        btn.textContent?.trim().includes("Next")
      );
      assert.ok(nextButton);
      await act(async () => {
        nextButton.click();
      });

      assert.equal(document.querySelector("#featured-heading"), null);
      assert.match(document.body.textContent ?? "", /Showing 51–65 of 65 articles/);
      assert.match(document.body.textContent ?? "", /Public Article #51/);
      assert.match(document.body.textContent ?? "", /Public Article #65/);
    });
  });

  describe("Admin Docs pagination views & API helpers", () => {
    it("sends pagination and filter params in docs API helpers", async () => {
      const seenRequests: Array<{ url?: string; params?: Record<string, unknown> }> = [];
      apiClient.defaults.adapter = async (config) => {
        seenRequests.push({
          url: config.url,
          params: config.params as Record<string, unknown>,
        });
        const page = Number((config.params as Record<string, unknown>)?.page ?? 1);
        const perPage = Number(
          (config.params as Record<string, unknown>)?.per_page ?? 20
        );
        if (config.url === "/admin/docs/groups") {
          const all = [makeDocGroup(1), makeDocGroup(2), makeDocGroup(3)];
          const slice =
            perPage === 100
              ? page === 1
                ? [all[0], all[1]]
                : [all[2]]
              : [all[0]];
          return {
            data: {
              status: true,
              message: "ok",
              data: makeEnvelope(slice, page, perPage === 100 ? 2 : perPage, 3),
            },
            status: 200,
            statusText: "OK",
            headers: {},
            config,
          };
        }

        const allDocs = [makeDocContent(1), makeDocContent(2)];
        return {
          data: {
            status: true,
            message: "ok",
            data: makeEnvelope(allDocs, page, perPage, 2),
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      };

      const groupPage = await getDocGroupsPageApi({
        page: 2,
        perPage: 20,
        search: "routing",
        versionId: "3",
      });
      assert.equal(groupPage.total, 3);
      assert.deepEqual(seenRequests[0], {
        url: "/admin/docs/groups",
        params: { page: 2, per_page: 20, search: "routing", doc_version_id: "3" },
      });

      const allGroups = await getDocGroupsApi();
      assert.deepEqual(
        allGroups.map((group) => group.id),
        [1, 2, 3]
      );

      seenRequests.length = 0;
      const contentPage = await getDocContentsPageApi({
        page: 1,
        perPage: 20,
        search: "middleware",
        versionId: "2",
        groupId: "5",
      });
      assert.equal(contentPage.total, 2);
      assert.deepEqual(seenRequests[0], {
        url: "/admin/docs/contents",
        params: {
          page: 1,
          per_page: 20,
          search: "middleware",
          doc_version_id: "2",
          doc_group_id: "5",
        },
      });

      const allContents = await getDocContentsApi();
      assert.equal(allContents.length, 2);
    });

    it("paginates Admin GroupsClient at 20 per page and resets to page 1 on search or version change", async () => {
      const versions = [makeDocVersion(1, "1.0.0"), makeDocVersion(2, "2.0.0")];
      const allGroups = Array.from({ length: 24 }, (_, i) =>
        makeDocGroup(i + 1, {
          parent_id: i + 1 === 24 ? 1 : null,
        })
      );
      const v2Group = makeDocGroup(99, {
        name: "Doc Group v2 Only",
        doc_version_id: 2,
      });

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-docs", "versions"], versions);
      queryClient.setQueryData(["admin-docs", "groups"], [...allGroups, v2Group]);
      queryClient.setQueryData(
        ["admin-docs", "groups", "page", 1, 20, "", "all"],
        makeEnvelope(allGroups.slice(0, 20), 1, 20, 24)
      );
      queryClient.setQueryData(
        ["admin-docs", "groups", "page", 2, 20, "", "all"],
        makeEnvelope(allGroups.slice(20, 24), 2, 20, 24)
      );
      queryClient.setQueryData(
        ["admin-docs", "groups", "page", 1, 20, "24", "all"],
        makeEnvelope([allGroups[23]], 1, 20, 1)
      );
      queryClient.setQueryData(
        ["admin-docs", "groups", "page", 1, 20, "", "2"],
        makeEnvelope([v2Group], 1, 20, 1)
      );
      queryClient.setQueryData(
        ["admin-docs", "groups", "page", 1, 20, "24", "2"],
        makeEnvelope([], 1, 20, 0)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <GroupsClient />
        </QueryClientProvider>
      );

      assert.match(document.body.textContent ?? "", /20 shown · 24 total/);
      assert.match(document.body.textContent ?? "", /Showing 1–20 of 24 groups/);
      assert.match(document.body.textContent ?? "", /Doc Group 01/);
      assert.equal((document.body.textContent ?? "").includes("Doc Group 24"), false);

      const page2Btn = Array.from(document.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "2"
      );
      assert.ok(page2Btn);
      await act(async () => {
        page2Btn.click();
      });

      assert.match(document.body.textContent ?? "", /4 shown · 24 total/);
      assert.match(document.body.textContent ?? "", /Showing 21–24 of 24 groups/);
      assert.match(document.body.textContent ?? "", /Doc Group 24/);
      // Parent group lookup still resolves Doc Group 01 from full groups list across pages
      assert.match(document.body.textContent ?? "", /Doc Group 01/);

      const searchInput = document.querySelector<HTMLInputElement>(
        "input[aria-label='Search groups']"
      );
      assert.ok(searchInput);
      await act(async () => {
        setNativeInputValue(searchInput, "24");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /Doc Group 24/);

      const versionSelect = document.querySelector<HTMLSelectElement>("select");
      assert.ok(versionSelect);
      await act(async () => {
        setNativeInputValue(searchInput, "");
        setNativeSelectValue(versionSelect, "2");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /Doc Group v2 Only/);
    });

    it("paginates Admin ContentsClient at 20 per page and resets to page 1 on filter or search change", async () => {
      const versions = [makeDocVersion(1, "1.0.0"), makeDocVersion(2, "2.0.0")];
      const groups = [
        makeDocGroup(1, { name: "Getting Started", doc_version_id: 1 }),
        makeDocGroup(2, { name: "ORM Guide", doc_version_id: 2 }),
      ];
      const allContents = Array.from({ length: 25 }, (_, i) =>
        makeDocContent(i + 1, {
          doc_version_id: 1,
          doc_group_id: 1,
        })
      );
      const ormDoc = makeDocContent(99, {
        title: "ORM Transactions",
        doc_version_id: 2,
        doc_group_id: 2,
      });

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-docs", "versions"], versions);
      queryClient.setQueryData(["admin-docs", "groups"], groups);
      queryClient.setQueryData(
        ["admin-docs", "contents", "page", 1, 20, "", "all", "all"],
        makeEnvelope(allContents.slice(0, 20), 1, 20, 25)
      );
      queryClient.setQueryData(
        ["admin-docs", "contents", "page", 2, 20, "", "all", "all"],
        makeEnvelope(allContents.slice(20, 25), 2, 20, 25)
      );
      queryClient.setQueryData(
        ["admin-docs", "contents", "page", 1, 20, "", "2", "all"],
        makeEnvelope([ormDoc], 1, 20, 1)
      );
      queryClient.setQueryData(
        ["admin-docs", "contents", "page", 1, 20, "", "2", "2"],
        makeEnvelope([ormDoc], 1, 20, 1)
      );
      queryClient.setQueryData(
        ["admin-docs", "contents", "page", 1, 20, "Transactions", "2", "2"],
        makeEnvelope([ormDoc], 1, 20, 1)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <ContentsClient />
        </QueryClientProvider>
      );

      assert.match(document.body.textContent ?? "", /20 shown · 25 total/);
      assert.match(document.body.textContent ?? "", /Showing 1–20 of 25 contents/);
      assert.match(document.body.textContent ?? "", /Doc Page #01/);
      assert.equal((document.body.textContent ?? "").includes("Doc Page #25"), false);

      const nextButton = Array.from(document.querySelectorAll("button")).find((btn) =>
        btn.textContent?.trim().includes("Next")
      );
      assert.ok(nextButton);
      await act(async () => {
        nextButton.click();
      });

      assert.match(document.body.textContent ?? "", /5 shown · 25 total/);
      assert.match(document.body.textContent ?? "", /Showing 21–25 of 25 contents/);
      assert.match(document.body.textContent ?? "", /Doc Page #25/);

      const selects = document.querySelectorAll<HTMLSelectElement>("select");
      assert.equal(selects.length, 2);
      await act(async () => {
        setNativeSelectValue(selects[0], "2");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /ORM Transactions/);

      await act(async () => {
        setNativeSelectValue(selects[1], "2");
      });

      const searchInput = document.querySelector<HTMLInputElement>(
        "input[aria-label='Search documentation content']"
      );
      assert.ok(searchInput);
      await act(async () => {
        setNativeInputValue(searchInput, "Transactions");
      });

      assert.match(document.body.textContent ?? "", /1 shown · 1 total/);
      assert.match(document.body.textContent ?? "", /ORM Transactions/);
    });
  });
});
