import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import {
  appendOptionalImageDimensions,
  describeImageResizeBehavior,
  MAX_IMAGE_DIMENSION,
  parseOptionalDimensionInput,
  validateImageDimensions,
} from "../lib/form/image-dimensions";
import { ImageDimensionsFields } from "../app/components/form/ImageDimensionsFields";
import RichTextEditor from "../app/components/editor/RichTextEditor";
import CategoriesClient from "../app/admin/blog/categories/CategoriesClient";
import PostsClient from "../app/admin/blog/posts/PostsClient";
import BlogPostForm from "../app/admin/blog/posts/components/BlogPostForm";
import AuthorsClient from "../app/admin/users/authors/AuthorsClient";
import GroupsClient from "../app/admin/docs/groups/GroupsClient";

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  );
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

describe("WebP Image Conversion & Optional Resize Dimensions", () => {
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

  async function renderComponent(element: ReactElement): Promise<void> {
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
    mountedContainer = document.createElement("div");
    document.body.appendChild(mountedContainer);
    mountedRoot = createRoot(mountedContainer);
    await act(async () => {
      mountedRoot?.render(element);
    });
  }

  it("parses, validates, and describes optional image dimensions cleanly", () => {
    assert.deepEqual(parseOptionalDimensionInput(""), { value: null });
    assert.deepEqual(parseOptionalDimensionInput("  "), { value: null });
    assert.deepEqual(parseOptionalDimensionInput("800"), { value: 800 });

    assert.ok(parseOptionalDimensionInput("0", "Width").error);
    assert.ok(parseOptionalDimensionInput("-12", "Width").error);
    assert.ok(parseOptionalDimensionInput("12.5", "Width").error);
    assert.ok(
      parseOptionalDimensionInput(String(MAX_IMAGE_DIMENSION + 1), "Height").error
    );

    const validPair = validateImageDimensions("1200", "");
    assert.equal(validPair.hasError, false);
    assert.equal(validPair.width, 1200);
    assert.equal(validPair.height, null);

    assert.match(describeImageResizeBehavior("", ""), /original dimensions.*WebP/i);
    assert.match(
      describeImageResizeBehavior("800", ""),
      /width to 800px.*proportional height.*WebP/i
    );
    assert.match(
      describeImageResizeBehavior("", "450"),
      /height to 450px.*proportional width.*WebP/i
    );
    assert.match(describeImageResizeBehavior("800", "600"), /800 x 600px.*WebP/i);
  });

  it("appends only provided dimensions to FormData", () => {
    const emptyForm = new FormData();
    appendOptionalImageDimensions(emptyForm, { width: null, height: null });
    assert.equal(emptyForm.get("width"), null);
    assert.equal(emptyForm.get("height"), null);

    const prefixedForm = new FormData();
    appendOptionalImageDimensions(
      prefixedForm,
      { width: 640, height: null },
      "thumbnail"
    );
    assert.equal(prefixedForm.get("thumbnail_width"), "640");
    assert.equal(prefixedForm.get("thumbnail_height"), null);
  });

  it("renders ImageDimensionsFields with live hints, errors, and Enter submission", async () => {
    let widthVal = "";
    let heightVal = "";
    let enterCount = 0;

    await renderComponent(
      <ImageDimensionsFields
        width={widthVal}
        height={heightVal}
        onWidthChange={(value) => {
          widthVal = value;
        }}
        onHeightChange={(value) => {
          heightVal = value;
        }}
        widthError="Width invalid"
        onEnterKey={() => {
          enterCount += 1;
        }}
      />
    );

    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>("input[type='number']"));
    assert.equal(inputs.length, 2);
    assert.match(document.body.textContent ?? "", /Keeps original dimensions.*WebP/);
    assert.match(document.body.textContent ?? "", /Width invalid/);

    await act(async () => {
      setNativeInputValue(inputs[0], "500");
      inputs[0].dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })
      );
    });
    assert.equal(widthVal, "500");
    assert.equal(enterCount, 1);
  });

  it("renders optional dimension inputs on all admin image upload modals and RichTextEditor", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["admin-blog", "categories"], [
      {
        id: 1,
        name: "Backend",
        slug: "backend",
        description: null,
        parent_id: null,
        sort_order: 1,
        image: null,
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ]);
    queryClient.setQueryData(["admin-blog", "categories", "page", 1, 20, ""], {
      data: queryClient.getQueryData(["admin-blog", "categories"]),
      current_page: 1,
      per_page: 20,
      total: 1,
      last_page: 1,
      from: 1,
      to: 1,
      has_more_pages: false,
      has_previous_page: false,
    });
    queryClient.setQueryData(["admin-blog", "posts"], []);
    queryClient.setQueryData(["admin-blog", "posts", "page", 1, 20, "", "all", "all"], {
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
    queryClient.setQueryData(["admin-blog", "authors"], []);
    queryClient.setQueryData(["admin-blog", "tags", "picker", ""], {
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
    queryClient.setQueryData(["admin-blog-authors"], []);
    queryClient.setQueryData(["admin-authors"], []);
    queryClient.setQueryData(["admin-docs", "versions"], [
      {
        id: 1,
        version: "0.5.x",
        slug: "0.5.x",
        description: null,
        sort_order: 1,
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
      },
    ]);
    queryClient.setQueryData(["admin-docs", "groups"], []);

    // 1. RichTextEditor Insert Image modal
    await renderComponent(
      <RichTextEditor value="" onChange={() => {}} />
    );
    const insertImgBtn = document.querySelector<HTMLButtonElement>(
      "button[aria-label='Upload image']"
    );
    assert.ok(insertImgBtn);
    await act(async () => {
      insertImgBtn.click();
    });
    assert.equal(
      document.querySelectorAll("input[placeholder='Original width']").length,
      1
    );
    assert.equal(
      document.querySelectorAll("input[placeholder='Original height']").length,
      1
    );

    // 2. CategoriesClient Add category modal
    await renderComponent(
      <QueryClientProvider client={queryClient}>
        <CategoriesClient />
      </QueryClientProvider>
    );
    const addCategoryBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add category")
    );
    assert.ok(addCategoryBtn);
    await act(async () => {
      addCategoryBtn.click();
    });
    assert.equal(
      document.querySelectorAll("input[placeholder='Original width']").length,
      1
    );

    // 3. PostsClient links to dedicated Create page & BlogPostForm has independent thumbnail & feature image dimension pairs
    await renderComponent(
      <QueryClientProvider client={queryClient}>
        <PostsClient />
      </QueryClientProvider>
    );
    const addPostLink = Array.from(document.querySelectorAll("a")).find((a) =>
      a.textContent?.includes("New post")
    );
    assert.ok(addPostLink);
    assert.equal(addPostLink.getAttribute("href"), "/admin/blog/posts/create");

    await renderComponent(
      <QueryClientProvider client={queryClient}>
        <BlogPostForm mode="create" />
      </QueryClientProvider>
    );
    assert.equal(
      document.querySelectorAll("input[placeholder='Original width']").length,
      2
    );
    assert.equal(
      document.querySelectorAll("input[placeholder='Original height']").length,
      2
    );

    // 4. AuthorsClient Add author modal
    await renderComponent(
      <QueryClientProvider client={queryClient}>
        <AuthorsClient />
      </QueryClientProvider>
    );
    const addAuthorBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add author")
    );
    assert.ok(addAuthorBtn);
    await act(async () => {
      addAuthorBtn.click();
    });
    assert.equal(
      document.querySelectorAll("input[placeholder='Original width']").length,
      1
    );

    // 5. GroupsClient Add doc group modal
    await renderComponent(
      <QueryClientProvider client={queryClient}>
        <GroupsClient />
      </QueryClientProvider>
    );
    const addGroupBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add Group")
    );
    assert.ok(addGroupBtn);
    await act(async () => {
      addGroupBtn.click();
    });
    assert.equal(
      document.querySelectorAll("input[placeholder='Original width']").length,
      1
    );
  });
});
