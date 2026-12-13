import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import CategoriesClient from "../app/admin/jobs/categories/CategoriesClient";
import JobForm from "../app/admin/jobs/components/JobForm";
import type { JobCategory } from "../app/admin/jobs/types/job.type";
import {
  buildJobCategorySelectOptions,
  getJobCategoryDescendantIds,
} from "../lib/jobs/category-options";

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

const SAMPLE_CATEGORIES: JobCategory[] = [
  {
    id: 1,
    parent_id: null,
    name: "Engineering",
    slug: "engineering",
    description: "Core software teams",
    sort_order: 1,
    is_active: true,
    jobs_count: 5,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 2,
    parent_id: 1,
    name: "Runtime Systems",
    slug: "runtime-systems",
    description: "Async runtime & compiler",
    sort_order: 2,
    is_active: true,
    jobs_count: 2,
    parent: { id: 1, name: "Engineering", slug: "engineering" },
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 3,
    parent_id: 2,
    name: "Database Drivers",
    slug: "database-drivers",
    description: "Postgres & pooling",
    sort_order: 3,
    is_active: true,
    jobs_count: 1,
    parent: { id: 2, name: "Runtime Systems", slug: "runtime-systems" },
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
];

describe("Hierarchical Job Categories & JobForm", () => {
  it("computes descendant exclusions and grouped tree options accurately", () => {
    const descendants = getJobCategoryDescendantIds(SAMPLE_CATEGORIES, 1);
    assert.deepEqual(Array.from(descendants).sort(), [2, 3]);

    const excludeSet = new Set([1, ...descendants]);
    const optionsWhenEditingRoot = buildJobCategorySelectOptions(
      SAMPLE_CATEGORIES,
      { excludeIds: excludeSet },
    );
    assert.equal(optionsWhenEditingRoot.length, 0);

    const allOptions = buildJobCategorySelectOptions(SAMPLE_CATEGORIES);
    assert.equal(allOptions.length, 1);
    assert.equal(allOptions[0].label, "Engineering");
    assert.equal(allOptions[0].children?.[0].label, "Runtime Systems");
    assert.equal(
      allOptions[0].children?.[0].children?.[0].label,
      "Database Drivers",
    );
  });

  it("renders Parent column and excludes self/descendants when editing a category", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["admin-jobs", "categories"], SAMPLE_CATEGORIES);
    queryClient.setQueryData(
      ["admin-jobs", "categories", "page", 1, 20, ""],
      {
        data: SAMPLE_CATEGORIES,
        current_page: 1,
        per_page: 20,
        total: SAMPLE_CATEGORIES.length,
        last_page: 1,
        from: 1,
        to: SAMPLE_CATEGORIES.length,
      },
    );

    await renderWithQuery(queryClient, <CategoriesClient />);

    const tableText = document.body.textContent ?? "";
    assert.match(tableText, /Top level/);
    assert.match(tableText, /Engineering/);
    assert.match(tableText, /Runtime Systems/);

    const editRootButton = document.querySelector<HTMLButtonElement>(
      "button[aria-label='Edit Engineering']",
    );
    assert.ok(editRootButton);
    await act(async () => {
      editRootButton.click();
    });

    const parentTrigger = document.getElementById(
      "job-category-parent-select",
    ) as HTMLButtonElement | null;
    assert.ok(parentTrigger);
    await act(async () => {
      parentTrigger.click();
    });

    assert.equal(
      document.body.textContent?.includes("No job categories available") ||
        document.body.textContent?.includes("No options") ||
        !Array.from(document.querySelectorAll("[role='option']")).some((el) =>
          el.textContent?.includes("Runtime Systems"),
        ),
      true,
    );
  });

  it("renders grouped category selector inside JobForm", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["admin-jobs", "categories"], SAMPLE_CATEGORIES);

    await renderWithQuery(queryClient, <JobForm mode="create" />);

    const trigger = document.getElementById(
      "job-category-select",
    ) as HTMLButtonElement | null;
    assert.ok(trigger);
    await act(async () => {
      trigger.click();
    });

    const optionTexts = Array.from(
      document.querySelectorAll("[role='option']"),
    ).map((el) => el.textContent ?? "");
    assert.ok(optionTexts.some((txt) => txt.includes("Engineering")));
    assert.ok(optionTexts.some((txt) => txt.includes("Runtime Systems")));
    assert.ok(optionTexts.some((txt) => txt.includes("Database Drivers")));
  });
});
