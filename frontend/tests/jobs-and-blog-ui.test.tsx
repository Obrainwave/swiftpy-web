import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import { JobsSection } from "../app/components/home/JobsSection";
import BlogPostDetail from "../app/blog/components/BlogPostDetail";
import type { PublicJob, PublicJobCategory } from "../app/jobs/types/job.type";
import type { BlogPost } from "../app/blog/data/posts";
import type { BlogCategory } from "../app/blog/types/blog.type";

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

describe("Homepage JobsSection & BlogPostDetail", () => {
  it("links external-url jobs directly outside and internal jobs to /jobs/[slug], with category filters", async () => {
    const categories: PublicJobCategory[] = [
      { id: 1, name: "Engineering", slug: "engineering", description: null, jobs_count: 2 },
      { id: 2, name: "DevRel", slug: "devrel", description: null, jobs_count: 1 },
    ];
    const jobs: PublicJob[] = [
      {
        id: 1,
        job_category_id: 1,
        title: "External Partner Role",
        slug: "external-partner-role",
        company_name: "Partner Corp",
        location: "Remote",
        work_mode: "remote",
        employment_type: "full_time",
        experience_level: "Senior",
        salary_range: "$160k",
        summary: "Hosted on partner careers site.",
        description: null,
        external_url: "https://partners.example.com/jobs/99",
        application_email: null,
        is_featured: true,
        application_deadline: null,
        published_at: "2026-12-01T00:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
        category: { id: 1, name: "Engineering", slug: "engineering" },
      },
      {
        id: 2,
        job_category_id: 1,
        title: "Core Framework Engineer",
        slug: "core-framework-engineer",
        company_name: "SwiftPY",
        location: "Remote / Europe",
        work_mode: "hybrid",
        employment_type: "full_time",
        experience_level: "Mid",
        salary_range: null,
        summary: "Hosted internally on SwiftPY.",
        description: "<p>Full role description</p>",
        external_url: null,
        application_email: "jobs@swiftpy.dev",
        is_featured: false,
        application_deadline: null,
        published_at: "2026-12-02T00:00:00Z",
        created_at: "2026-12-02T00:00:00Z",
        category: { id: 1, name: "Engineering", slug: "engineering" },
      },
    ];
    const devrelJob: PublicJob = {
      ...jobs[1],
      id: 3,
      job_category_id: 2,
      title: "Developer Advocate",
      slug: "developer-advocate",
      category: { id: 2, name: "DevRel", slug: "devrel" },
    };

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["public-jobs", "categories"], categories);
    queryClient.setQueryData(
      ["public-jobs", "list", "", "", "", "", null],
      [...jobs, devrelJob],
    );
    queryClient.setQueryData(
      ["public-jobs", "list", "devrel", "", "", "", null],
      [devrelJob],
    );

    await renderWithQuery(queryClient, <JobsSection />);

    const externalLink = Array.from(document.querySelectorAll("a")).find((a) =>
      a.textContent?.includes("External Partner Role"),
    );
    assert.ok(externalLink);
    assert.equal(
      externalLink.getAttribute("href"),
      "https://partners.example.com/jobs/99",
    );
    assert.equal(externalLink.getAttribute("target"), "_blank");

    const internalLink = Array.from(document.querySelectorAll("a")).find((a) =>
      a.textContent?.includes("Core Framework Engineer"),
    );
    assert.ok(internalLink);
    assert.equal(
      internalLink.getAttribute("href"),
      "/jobs/core-framework-engineer",
    );
    assert.equal(internalLink.getAttribute("target"), null);

    // Filter by DevRel category
    const devrelBtn = Array.from(document.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("DevRel"),
    );
    assert.ok(devrelBtn);
    await act(async () => {
      devrelBtn.click();
    });

    assert.match(document.body.textContent ?? "", /Developer Advocate/);
    assert.equal(
      (document.body.textContent ?? "").includes("External Partner Role"),
      false,
    );
  });

  it("renders Docs-styled code blocks and at most 5 top categories on BlogPostDetail", async () => {
    const post: BlogPost = {
      slug: "async-orm-guide",
      title: "Async ORM Guide",
      excerpt: "Fast queries with SwiftPY.",
      category: "Engineering",
      categorySlug: "engineering",
      tags: ["ORM", "AsyncIO"],
      readingTime: "4 min read",
      coverStyle: "database",
      content: "Intro paragraph.\n\n```python\nfrom swiftpy import Router\nprint('ok')\n```",
      author: { name: "Jane Doe" },
      createdAt: "2026-12-01T00:00:00Z",
    };
    const topSixFromApi: BlogCategory[] = Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      name: `Top Category ${i + 1}`,
      slug: `top-category-${i + 1}`,
      image: null,
      posts_count: 10 - i,
    }));

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["public-blog", "post", "async-orm-guide"], post);
    queryClient.setQueryData(["public-blog", "posts", "", ""], [post]);
    queryClient.setQueryData(["public-blog", "categories", "top", 5], topSixFromApi);

    await renderWithQuery(queryClient, <BlogPostDetail slug="async-orm-guide" />);

    // Shared PublishedCodeBlock renders Copy button + Python header bar just like public Docs
    const copyBtn = document.querySelector<HTMLButtonElement>(
      "button[aria-label='Copy code to clipboard']",
    );
    assert.ok(copyBtn);
    assert.match(document.body.textContent ?? "", /Python/);
    assert.match(document.body.textContent ?? "", /Copy code/);

    // Sidebar lists at most 5 categories with blog category links
    const categoriesSection = document
      .querySelector("#categories-heading")
      ?.closest("section");
    assert.ok(categoriesSection);
    const categoryLinks = Array.from(categoriesSection.querySelectorAll("a"));
    assert.equal(categoryLinks.length, 5);
    assert.equal(
      categoryLinks[0].getAttribute("href"),
      "/blog?category=top-category-1",
    );
    assert.equal(
      categoriesSection.textContent?.includes("Top Category 6"),
      false,
    );
  });
});
