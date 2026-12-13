import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import {
  buildGroupedSelectTree,
  clampGroupedSelectLevels,
  filterGroupedSelectTree,
  filterSearchableOptions,
  findGroupedOptionByValue,
  flattenGroupedOptions,
  type GroupedSelectOption,
} from "../lib/form/grouped-select";
import { normalizePaginatedResponse, type PaginatedResponse } from "../lib/api/pagination";
import { buildBlogCategorySelectOptions } from "../lib/blog/category-options";
import { SearchableSelect } from "../app/components/form/SearchableSelect";
import { SearchableGroupedSelect } from "../app/components/form/SearchableGroupedSelect";
import CategoriesClient from "../app/admin/blog/categories/CategoriesClient";
import PostsClient from "../app/admin/blog/posts/PostsClient";
import BlogPostForm from "../app/admin/blog/posts/components/BlogPostForm";
import BlogListing from "../app/blog/components/BlogListing";
import type { BlogCategory, BlogPost } from "../app/admin/blog/types/blog.type";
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

function makePage<T>(items: T[], perPage = 20): PaginatedResponse<T> {
  return normalizePaginatedResponse(items, perPage);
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

const CAT_BACKEND: BlogCategory = {
  id: 1,
  name: "Backend",
  slug: "backend",
  description: "Server engineering",
  parent_id: null,
  sort_order: 1,
  image: null,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  parent: null,
};

const CAT_ORM: BlogCategory = {
  id: 2,
  name: "ORM",
  slug: "orm",
  description: "Database modeling",
  parent_id: 1,
  sort_order: 1,
  image: null,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  parent: CAT_BACKEND,
};

const CAT_MIGRATIONS: BlogCategory = {
  id: 3,
  name: "Migrations",
  slug: "migrations",
  description: "Schema evolution",
  parent_id: 2,
  sort_order: 1,
  image: null,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  parent: CAT_ORM,
};

const CAT_AI: BlogCategory = {
  id: 4,
  name: "AI Stack",
  slug: "ai-stack",
  description: "LLM tooling",
  parent_id: null,
  sort_order: 2,
  image: null,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  parent: null,
};

const SAMPLE_CATEGORIES: BlogCategory[] = [
  CAT_BACKEND,
  CAT_ORM,
  CAT_MIGRATIONS,
  CAT_AI,
];

describe("SearchableSelect, SearchableGroupedSelect & Blog Categories", () => {
  let mountedRoot: Root | null = null;
  let mountedContainer: HTMLDivElement | null = null;

  before(() => {
    ensureDomEnvironment();
  });

  afterEach(async () => {
    if (mountedRoot) {
      await act(async () => {
        mountedRoot?.unmount();
      });
      mountedRoot = null;
    }
    if (mountedContainer && mountedContainer.parentNode) {
      mountedContainer.parentNode.removeChild(mountedContainer);
      mountedContainer = null;
    }
    document.body.innerHTML = "";
  });

  async function renderComponent(element: ReactElement): Promise<HTMLDivElement> {
    mountedContainer = document.createElement("div");
    document.body.appendChild(mountedContainer);
    mountedRoot = createRoot(mountedContainer);
    await act(async () => {
      mountedRoot?.render(element);
    });
    return mountedContainer;
  }

  describe("grouped-select pure helpers", () => {
    it("clamps requested levels between 1 and 3", () => {
      assert.equal(clampGroupedSelectLevels(undefined), 3);
      assert.equal(clampGroupedSelectLevels(Number.NaN), 3);
      assert.equal(clampGroupedSelectLevels(0), 1);
      assert.equal(clampGroupedSelectLevels(1), 1);
      assert.equal(clampGroupedSelectLevels(2), 2);
      assert.equal(clampGroupedSelectLevels(3), 3);
      assert.equal(clampGroupedSelectLevels(6), 3);
    });

    it("filters flat options by label, description, and keywords", () => {
      const options = [
        { value: "py", label: "Python", description: "Async runtime", keywords: ["asgi"] },
        { value: "sql", label: "SQL", description: "PostgreSQL queries", keywords: ["db"] },
      ];
      assert.equal(filterSearchableOptions(options, "").length, 2);
      assert.deepEqual(
        filterSearchableOptions(options, "asgi").map((o) => o.value),
        ["py"]
      );
      assert.deepEqual(
        filterSearchableOptions(options, "postgres db").map((o) => o.value),
        ["sql"]
      );
      assert.equal(filterSearchableOptions(options, "rust").length, 0);
    });

    it("builds a cycle-safe tree up to 3 levels and clamps deeper items onto level 3", () => {
      const records = [
        { id: 10, parent_id: null, name: "Backend", sort_order: 1 },
        { id: 20, parent_id: 10, name: "ORM", sort_order: 1 },
        { id: 30, parent_id: 20, name: "Migrations", sort_order: 1 },
        { id: 40, parent_id: 30, name: "Rollbacks", sort_order: 1 }, // Depth 4 -> clamped to depth 2
        { id: 50, parent_id: 60, name: "Cycle A", sort_order: 2 },
        { id: 60, parent_id: 50, name: "Cycle B", sort_order: 3 },
      ];

      const tree = buildGroupedSelectTree(records, {
        getId: (item) => item.id,
        getParentId: (item) => item.parent_id,
        getLabel: (item) => item.name,
        getSortOrder: (item) => item.sort_order,
        maxLevels: 3,
      });

      const flattened = flattenGroupedOptions(tree, 3);
      assert.equal(flattened.length, 6);

      const byValue = new Map(flattened.map((row) => [row.value, row]));
      assert.equal(byValue.get("10")?.depth, 0);
      assert.equal(byValue.get("20")?.depth, 1);
      assert.equal(byValue.get("30")?.depth, 2);
      assert.equal(byValue.get("40")?.depth, 2);
      assert.ok(byValue.has("50"));
      assert.ok(byValue.has("60"));
    });

    it("filters hierarchical trees while preserving ancestor paths and finding values", () => {
      const tree = buildBlogCategorySelectOptions(SAMPLE_CATEGORIES, {
        valueBy: "slug",
        maxLevels: 3,
      });

      const filteredLeaf = filterGroupedSelectTree(tree, "migrations");
      const leafRows = flattenGroupedOptions(filteredLeaf, 3);
      assert.deepEqual(
        leafRows.map((row) => `${row.level}:${row.label}`),
        ["1:Backend", "2:ORM", "3:Migrations"]
      );

      const multiTermFiltered = filterGroupedSelectTree(tree, "backend mig");
      const multiTermRows = flattenGroupedOptions(multiTermFiltered, 3);
      assert.deepEqual(
        multiTermRows.map((row) => row.value),
        ["backend", "orm", "migrations"]
      );

      const selected = findGroupedOptionByValue(tree, "migrations", 3);
      assert.deepEqual(selected?.pathLabels, ["Backend", "ORM", "Migrations"]);
      assert.equal(selected?.parentPathLabel, "Backend / ORM");
    });
  });

  describe("SearchableSelect component", () => {
    it("opens, filters, selects via click and keyboard, and clears selection", async () => {
      let latest = "";
      await renderComponent(
        <form>
          <SearchableSelect
            name="framework"
            label="Framework"
            placeholder="Pick framework"
            searchPlaceholder="Filter frameworks..."
            clearable
            options={[
              { value: "swiftpy", label: "SwiftPY", keywords: ["ai", "orm"] },
              { value: "fastapi", label: "FastAPI", disabled: true },
              { value: "django", label: "Django", description: "Batteries included" },
            ]}
            onChange={(value) => {
              latest = value;
            }}
          />
        </form>
      );

      const trigger = document.querySelector<HTMLButtonElement>("button[role='combobox']");
      assert.ok(trigger);
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      await act(async () => {
        trigger.click();
      });

      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const searchBox = document.querySelector<HTMLInputElement>("input[role='searchbox']");
      assert.ok(searchBox);
      assert.equal(document.activeElement, searchBox);

      // Search filters down options cleanly
      await act(async () => {
        setNativeInputValue(searchBox, "batteries");
      });
      const filteredOptions = Array.from(document.querySelectorAll("[role='option']"));
      assert.equal(filteredOptions.length, 1);
      assert.match(filteredOptions[0].textContent ?? "", /Django/);

      // Clear search and test keyboard navigation skipping disabled item
      await act(async () => {
        setNativeInputValue(searchBox, "");
      });
      await act(async () => {
        searchBox.dispatchEvent(
          new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
        );
      });
      await act(async () => {
        searchBox.dispatchEvent(
          new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })
        );
      });

      assert.equal(latest, "django");
      const hiddenInput = document.querySelector<HTMLInputElement>("input[name='framework']");
      assert.equal(hiddenInput?.value, "django");
      assert.equal(document.querySelector("[role='listbox']"), null);

      // Test inline clear button
      const clearButton = document.querySelector<HTMLButtonElement>(
        "button[aria-label='Clear selection']"
      );
      assert.ok(clearButton);
      await act(async () => {
        clearButton.click();
      });
      assert.equal(latest, "");
      assert.equal(hiddenInput?.value, "");
    });

    it("closes on outside mousedown without changing the current value", async () => {
      await renderComponent(
        <div>
          <SearchableSelect
            defaultValue="py"
            options={[
              { value: "py", label: "Python" },
              { value: "ts", label: "TypeScript" },
            ]}
          />
          <button type="button" id="outside-target">
            Outside
          </button>
        </div>
      );

      const trigger = document.querySelector<HTMLButtonElement>("button[role='combobox']");
      assert.ok(trigger);

      await act(async () => {
        trigger.click();
      });
      assert.ok(document.querySelector("[role='listbox']"));

      const outside = document.querySelector("#outside-target");
      assert.ok(outside);
      await act(async () => {
        outside.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true }));
      });
      assert.equal(document.querySelector("[role='listbox']"), null);
    });
  });

  describe("SearchableGroupedSelect component", () => {
    const TREE_OPTIONS: GroupedSelectOption[] = [
      {
        value: "backend",
        label: "Backend",
        selectable: false,
        children: [
          {
            value: "orm",
            label: "ORM",
            children: [
              {
                value: "migrations",
                label: "Migrations",
                children: [{ value: "seeds", label: "Seeds" }],
              },
            ],
          },
        ],
      },
      {
        value: "ai",
        label: "AI Stack",
      },
    ];

    it("renders 3 hierarchy levels, respects maxLevels, skips non-selectable headers, and protects Escape from parent modals", async () => {
      let docEscapeFired = 0;
      const docListener = (event: KeyboardEvent) => {
        if (event.key === "Escape") docEscapeFired += 1;
      };
      document.addEventListener("keydown", docListener);

      try {
        let selected = "";
        await renderComponent(
          <SearchableGroupedSelect
            label="Category"
            maxLevels={3}
            options={TREE_OPTIONS}
            emptyOption={{ value: "", label: "All categories" }}
            value={selected}
            onChange={(value) => {
              selected = value;
            }}
          />
        );

        const trigger = document.querySelector<HTMLButtonElement>("button[role='combobox']");
        assert.ok(trigger);

        await act(async () => {
          trigger.click();
        });

        const header = document.querySelector("[role='presentation']");
        assert.ok(header);
        assert.equal(header.getAttribute("data-depth"), "0");
        assert.match(header.textContent ?? "", /Backend/);

        const level2 = document.querySelector("[data-value='orm']");
        const level3 = document.querySelector("[data-value='migrations']");
        const clampedLevel4 = document.querySelector("[data-value='seeds']");
        assert.equal(level2?.getAttribute("data-depth"), "1");
        assert.equal(level3?.getAttribute("data-depth"), "2");
        assert.equal(clampedLevel4?.getAttribute("data-depth"), "2");

        // Escape should close the dropdown without bubbling to document-level modal handlers
        await act(async () => {
          document.dispatchEvent(
            new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })
          );
        });
        assert.equal(document.querySelector("[role='listbox']"), null);
        assert.equal(docEscapeFired, 0);

        // Open again, search for level-3 item, verify parent path context & keyboard selection
        await act(async () => {
          trigger.click();
        });
        const searchBox = document.querySelector<HTMLInputElement>("input[role='searchbox']");
        assert.ok(searchBox);
        await act(async () => {
          setNativeInputValue(searchBox, "Migrations");
        });

        const optionRows = Array.from(document.querySelectorAll("[role='option']"));
        assert.equal(optionRows.some((row) => row.getAttribute("data-value") === "migrations"), true);
        assert.match(document.body.textContent ?? "", /Backend \/ ORM/);

        // First interactive row after empty filter is ORM (Backend header is skipped); ArrowDown reaches Migrations
        await act(async () => {
          searchBox.dispatchEvent(
            new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
          );
        });
        await act(async () => {
          searchBox.dispatchEvent(
            new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })
          );
        });
        assert.equal(selected, "migrations");
      } finally {
        document.removeEventListener("keydown", docListener);
      }
    });

    it("caps hierarchy visually when maxLevels is 2", async () => {
      await renderComponent(
        <SearchableGroupedSelect
          ariaLabel="Scoped categories"
          maxLevels={2}
          options={TREE_OPTIONS}
        />
      );

      const trigger = document.querySelector<HTMLButtonElement>("button[role='combobox']");
      assert.ok(trigger);
      await act(async () => {
        trigger.click();
      });

      const level2 = document.querySelector("[data-value='orm']");
      const clampedLevel3 = document.querySelector("[data-value='migrations']");
      assert.equal(level2?.getAttribute("data-depth"), "1");
      assert.equal(clampedLevel3?.getAttribute("data-depth"), "1");
    });
  });

  describe("Blog category integrations", () => {
    it("uses SearchableGroupedSelect in Admin CategoriesClient parent selector and excludes descendants", async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-blog", "categories"], SAMPLE_CATEGORIES);
      queryClient.setQueryData(
        ["admin-blog", "categories", "page", 1, 20, ""],
        makePage(SAMPLE_CATEGORIES, 20)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <CategoriesClient />
        </QueryClientProvider>
      );

      // Edit category #1 (Backend) — its descendants ORM (#2) & Migrations (#3) must be excluded
      const editButtons = Array.from(
        document.querySelectorAll<HTMLButtonElement>("button[aria-label^='Edit ']")
      );
      const editBackendBtn = editButtons.find((btn) =>
        btn.getAttribute("aria-label")?.includes("Backend")
      );
      assert.ok(editBackendBtn);

      await act(async () => {
        editBackendBtn.click();
      });

      const nativeSelects = document.querySelectorAll("select");
      assert.equal(nativeSelects.length, 0);

      const parentTrigger = document.querySelector<HTMLButtonElement>("#category-parent-select");
      assert.ok(parentTrigger);
      await act(async () => {
        parentTrigger.click();
      });

      assert.equal(document.querySelector("[data-value='1']"), null);
      assert.equal(document.querySelector("[data-value='2']"), null);
      assert.equal(document.querySelector("[data-value='3']"), null);
      assert.ok(document.querySelector("[data-value='4']"));

      // Close modal and open Add category so full 3-level hierarchy appears for parent selection
      const cancelBtn = Array.from(document.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "Cancel"
      );
      assert.ok(cancelBtn);
      await act(async () => {
        cancelBtn.click();
      });

      const addBtn = Array.from(document.querySelectorAll("button")).find((btn) =>
        btn.textContent?.includes("Add category")
      );
      assert.ok(addBtn);
      await act(async () => {
        addBtn.click();
      });

      const freshParentTrigger = document.querySelector<HTMLButtonElement>(
        "#category-parent-select"
      );
      assert.ok(freshParentTrigger);
      await act(async () => {
        freshParentTrigger.click();
      });

      assert.equal(document.querySelector("[data-value='1']")?.getAttribute("data-depth"), "0");
      assert.equal(document.querySelector("[data-value='2']")?.getAttribute("data-depth"), "1");
      assert.equal(document.querySelector("[data-value='3']")?.getAttribute("data-depth"), "2");

      const ormOption = document.querySelector<HTMLButtonElement>("[data-value='2']");
      assert.ok(ormOption);
      await act(async () => {
        ormOption.click();
      });

      const hiddenParentInput = document.querySelector<HTMLInputElement>("input[name='parent_id']");
      assert.equal(hiddenParentInput?.value, "2");
    });

    it("uses SearchableGroupedSelect for Admin PostsClient filter and BlogPostForm category field without modals", async () => {
      const samplePosts: BlogPost[] = [
        {
          id: 101,
          blog_category_id: 3,
          author_id: 1,
          title: "Zero-Downtime Migrations",
          slug: "zero-downtime-migrations",
          excerpt: "Schema evolution",
          content: "<p>Hello</p>",
          thumbnail: null,
          image: null,
          sort_order: 1,
          views: 10,
          tags: [
            {
              id: 1,
              name: "ORM",
              slug: "orm",
              is_active: true,
              created_at: "2026-12-01T12:00:00Z",
              updated_at: "2026-12-01T12:00:00Z",
            },
          ],
          canonical_url: null,
          meta_title: null,
          meta_description: null,
          status: "published",
          created_at: "2026-12-01T12:00:00Z",
          updated_at: "2026-12-01T12:00:00Z",
          category: CAT_MIGRATIONS,
          author: { id: 1, name: "Jane" },
        },
        {
          id: 102,
          blog_category_id: 4,
          author_id: 1,
          title: "Native RAG Pipelines",
          slug: "native-rag-pipelines",
          excerpt: "AI tools",
          content: "<p>RAG</p>",
          thumbnail: null,
          image: null,
          sort_order: 2,
          views: 5,
          tags: [
            {
              id: 2,
              name: "AI",
              slug: "ai",
              is_active: true,
              created_at: "2026-12-02T12:00:00Z",
              updated_at: "2026-12-02T12:00:00Z",
            },
          ],
          canonical_url: null,
          meta_title: null,
          meta_description: null,
          status: "published",
          created_at: "2026-12-02T12:00:00Z",
          updated_at: "2026-12-02T12:00:00Z",
          category: CAT_AI,
          author: { id: 1, name: "Jane" },
        },
      ];

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["admin-blog", "categories"], SAMPLE_CATEGORIES);
      queryClient.setQueryData(["admin-blog", "posts"], samplePosts);
      queryClient.setQueryData(
        ["admin-blog", "posts", "page", 1, 20, "", "all", "all"],
        makePage(samplePosts, 20)
      );
      queryClient.setQueryData(
        ["admin-blog", "posts", "page", 1, 20, "", "all", "3"],
        makePage([samplePosts[0]], 20)
      );
      queryClient.setQueryData(["admin-blog", "authors"], [
        { id: 1, name: "Jane", email: "jane@swiftpy.net", status: "active" },
      ]);
      queryClient.setQueryData(
        ["admin-blog", "tags", "picker", ""],
        makePage([], 20)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <PostsClient />
        </QueryClientProvider>
      );

      // Filter posts table using SearchableGroupedSelect to level-3 category Migrations (#3)
      const filterTrigger = document.querySelector<HTMLButtonElement>("#posts-category-filter");
      assert.ok(filterTrigger);
      await act(async () => {
        filterTrigger.click();
      });

      const filterMigrationsOption = document.querySelector<HTMLButtonElement>(
        "[data-value='3']"
      );
      assert.ok(filterMigrationsOption);
      assert.equal(filterMigrationsOption.getAttribute("data-depth"), "2");

      await act(async () => {
        filterMigrationsOption.click();
      });

      assert.match(document.body.textContent ?? "", /Zero-Downtime Migrations/);
      assert.equal(
        (document.body.textContent ?? "").includes("Native RAG Pipelines"),
        false
      );

      // Verify New post navigates to /admin/blog/posts/create (no modal) and Edit links to /edit
      const newPostLink = Array.from(document.querySelectorAll("a")).find((a) =>
        a.textContent?.includes("New post")
      );
      assert.ok(newPostLink);
      assert.equal(newPostLink.getAttribute("href"), "/admin/blog/posts/create");
      assert.equal(document.querySelector("[role='dialog']"), null);

      // Render dedicated BlogPostForm page component and verify SearchableGroupedSelect sets blog_category_id
      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <BlogPostForm mode="create" />
        </QueryClientProvider>
      );

      const categoryTrigger = document.querySelector<HTMLButtonElement>(
        "#post-category-select"
      );
      assert.ok(categoryTrigger);
      await act(async () => {
        categoryTrigger.click();
      });

      const level3Choice = document.querySelector<HTMLButtonElement>("[data-value='3']");
      assert.ok(level3Choice);
      await act(async () => {
        level3Choice.click();
      });

      const hiddenCategoryInput = document.querySelector<HTMLInputElement>(
        "input[name='blog_category_id']"
      );
      assert.equal(hiddenCategoryInput?.value, "3");
    });

    it("uses SearchableGroupedSelect in public BlogListing category filter with slug values", async () => {
      const publicCategories: PublicBlogCategory[] = SAMPLE_CATEGORIES.map((item) => ({
        id: item.id,
        name: item.name,
        slug: item.slug,
        parent_id: item.parent_id,
        sort_order: item.sort_order,
        image: null,
      }));

      const allPosts: PublicBlogPost[] = [
        {
          slug: "intro-to-swiftpy",
          title: "Intro to SwiftPY",
          excerpt: "Meet SwiftPY",
          category: "Backend",
          categorySlug: "backend",
          tags: ["intro"],
          readingTime: "3 min read",
          coverStyle: "routing",
          content: "",
          author: { name: "Team" },
          thumbnail: null,
          image: null,
          createdAt: "2026-12-01T12:00:00Z",
        },
        {
          slug: "schema-migrations-guide",
          title: "Schema Migrations Guide",
          excerpt: "Nested level 3 post",
          category: "Migrations",
          categorySlug: "migrations",
          tags: ["migrations"],
          readingTime: "5 min read",
          coverStyle: "routing",
          content: "",
          author: { name: "Team" },
          thumbnail: null,
          image: null,
          createdAt: "2026-12-02T12:00:00Z",
        },
      ];

      const queryClient = createTestQueryClient();
      queryClient.setQueryData(["public-blog", "categories"], publicCategories);
      queryClient.setQueryData(["public-blog", "posts", "", ""], allPosts);
      queryClient.setQueryData(["public-blog", "posts", "", "migrations"], [allPosts[1]]);
      queryClient.setQueryData(
        ["public-blog", "posts", "paginated", "", "", 1, 50],
        makePage(allPosts, 50)
      );
      queryClient.setQueryData(
        ["public-blog", "posts", "paginated", "", "migrations", 1, 50],
        makePage([allPosts[1]], 50)
      );

      await renderComponent(
        <QueryClientProvider client={queryClient}>
          <BlogListing />
        </QueryClientProvider>
      );

      assert.equal(document.querySelectorAll("select").length, 0);

      const trigger = document.querySelector<HTMLButtonElement>(
        "#public-blog-category-filter"
      );
      assert.ok(trigger);
      await act(async () => {
        trigger.click();
      });

      const migrationsOption = document.querySelector<HTMLButtonElement>(
        "[data-value='migrations']"
      );
      assert.ok(migrationsOption);
      assert.equal(migrationsOption.getAttribute("data-depth"), "2");

      await act(async () => {
        migrationsOption.click();
      });

      assert.match(document.body.textContent ?? "", /Schema Migrations Guide/);
      assert.equal((document.body.textContent ?? "").includes("Intro to SwiftPY"), false);
    });
  });
});
