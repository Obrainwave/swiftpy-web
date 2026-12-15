import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { Activity, act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import apiClient from "../app/api/interceptor";
import DocContentForm from "../app/admin/docs/contents/components/DocContentForm";
import useContentStore from "../app/admin/docs/stores/content.store";
import type {
  DocContent,
  DocContentPayload,
  DocGroup,
  DocVersion,
} from "../app/admin/docs/types/docs.type";

const SAMPLE_VERSIONS: DocVersion[] = [
  {
    id: 1,
    version: "v1.0",
    slug: "v1-0",
    description: "Initial release",
    sort_order: 1,
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 2,
    version: "v2.0",
    slug: "v2-0",
    description: "Next release",
    sort_order: 2,
    is_active: true,
    created_at: "2026-12-02T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
  },
];

const SAMPLE_GROUPS: DocGroup[] = [
  {
    id: 11,
    name: "Getting Started",
    subtitle: "Intro",
    slug: "getting-started",
    doc_version_id: 1,
    parent_id: null,
    description: null,
    sort_order: 1,
    icon: null,
    image: null,
    example_link: null,
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
  {
    id: 22,
    name: "Guides",
    subtitle: "Deep dive",
    slug: "guides",
    doc_version_id: 2,
    parent_id: null,
    description: null,
    sort_order: 2,
    icon: null,
    image: null,
    example_link: null,
    is_active: true,
    created_at: "2026-12-02T00:00:00Z",
    updated_at: "2026-12-02T00:00:00Z",
  },
];

const originalAdapter = apiClient.defaults.adapter;
const originalFormDataDescriptor = Object.getOwnPropertyDescriptor(
  globalThis,
  "FormData",
);

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  );
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function setNativeSelectValue(select: HTMLSelectElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    "value",
  );
  descriptor?.set?.call(select, value);
  select.dispatchEvent(new window.Event("change", { bubbles: true }));
}

function createValidationError(
  config: InternalAxiosRequestConfig,
  message: string,
  fieldErrors: Record<string, string[]>,
): AxiosError {
  return new AxiosError(
    "Request failed with status code 422",
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    {
      status: 422,
      statusText: "Unprocessable Entity",
      headers: {},
      config,
      data: { message, errors: fieldErrors },
    },
  );
}

describe("DocContentForm Activity state preservation & reset", () => {
  let mountedRoot: Root | null = null;
  let mountedContainer: HTMLDivElement | null = null;
  let activeQueryClient: QueryClient | null = null;

  before(() => {
    ensureDomEnvironment();
    Object.defineProperty(globalThis, "FormData", {
      configurable: true,
      writable: true,
      value: window.FormData,
    });
  });

  after(() => {
    if (originalFormDataDescriptor) {
      Object.defineProperty(globalThis, "FormData", originalFormDataDescriptor);
    }
  });

  afterEach(async () => {
    apiClient.defaults.adapter = originalAdapter;
    useContentStore.setState({
      search: "",
      versionId: "all",
      groupId: "all",
    });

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
    activeQueryClient?.clear();
    activeQueryClient = null;
    document.body.innerHTML = "";
  });

  function setupQueryClient(): QueryClient {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
        mutations: { retry: false, gcTime: Infinity },
      },
    });
    queryClient.setQueryData(["admin-docs", "versions"], SAMPLE_VERSIONS);
    queryClient.setQueryData(["admin-docs", "groups"], SAMPLE_GROUPS);
    queryClient.setQueryData(["admin-docs", "contents"], []);
    activeQueryClient = queryClient;
    return queryClient;
  }

  async function renderInActivity(
    queryClient: QueryClient,
    ui: ReactElement,
  ): Promise<HTMLDivElement> {
    const container = document.createElement("div");
    document.body.appendChild(container);
    mountedContainer = container;
    mountedRoot = createRoot(container);

    await act(async () => {
      mountedRoot?.render(
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
      );
    });
    return container;
  }

  async function rerenderInActivity(
    queryClient: QueryClient,
    ui: ReactElement,
  ): Promise<void> {
    await act(async () => {
      mountedRoot?.render(
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
      );
    });
  }

  function getFormControls(container: HTMLElement) {
    const form = container.querySelector("form");
    assert.ok(form, "Expected form element");
    const titleInput = form.querySelector<HTMLInputElement>('input[name="title"]');
    const slugInput = form.querySelector<HTMLInputElement>('input[name="slug"]');
    const sortInput = form.querySelector<HTMLInputElement>(
      'input[name="sort_order"]',
    );
    const activeCheckbox = form.querySelector<HTMLInputElement>(
      'input[name="is_active"]',
    );
    const selects = form.querySelectorAll<HTMLSelectElement>("select");
    const versionSelect = selects[0];
    const groupSelect = selects[1];
    const editorElement = form.querySelector<HTMLElement>(".rich-text-editor");
    const submitButton = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );

    assert.ok(titleInput, "Expected title input");
    assert.ok(slugInput, "Expected slug input");
    assert.ok(sortInput, "Expected sort_order input");
    assert.ok(activeCheckbox, "Expected is_active checkbox");
    assert.ok(versionSelect, "Expected version select");
    assert.ok(groupSelect, "Expected group select");
    assert.ok(editorElement, "Expected RichTextEditor surface");
    assert.ok(submitButton, "Expected submit button");

    return {
      form,
      titleInput,
      slugInput,
      sortInput,
      activeCheckbox,
      versionSelect,
      groupSelect,
      editorElement,
      submitButton,
    };
  }

  async function insertContentIntoEditor(
    container: HTMLElement,
    text: string,
  ): Promise<void> {
    const calloutButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Callout"]',
    );
    assert.ok(calloutButton, "Expected Callout toolbar button");
    await act(async () => {
      calloutButton.click();
    });

    const infoMenuItem = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ).find((btn) => btn.textContent?.includes("Information"));
    assert.ok(infoMenuItem, "Expected Information option in Callout menu");
    await act(async () => {
      infoMenuItem.click();
    });

    const labelInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Callout label"]',
    );
    assert.ok(labelInput, "Expected Callout label input");
    await act(async () => {
      setNativeInputValue(labelInput, text);
    });
  }

  function createMockDocsAdapter(
    onWrite: (
      config: InternalAxiosRequestConfig,
      contents: DocContent[],
    ) => ReturnType<AxiosAdapter>,
  ): AxiosAdapter {
    const contents: DocContent[] = [];
    return (async (config) => {
      const ok = (data: unknown) => ({
        data: { status: true, message: "OK", data },
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        config,
      });
      if (config.url?.endsWith("/admin/docs/versions")) {
        return ok(SAMPLE_VERSIONS);
      }
      if (config.url?.endsWith("/admin/docs/groups")) {
        return ok(SAMPLE_GROUPS);
      }
      if (config.url?.endsWith("/admin/docs/contents")) {
        return ok(contents);
      }
      return onWrite(config, contents);
    }) as AxiosAdapter;
  }

  it("resets the create form cleanly when re-entering after creating a doc content inside Activity", async () => {
    const queryClient = setupQueryClient();
    const submittedPayloads: DocContentPayload[] = [];
    let nextId = 100;

    apiClient.defaults.adapter = createMockDocsAdapter(
      async (config, contents) => {
        if (config.url?.endsWith("/admin/docs/contents/create")) {
          const parsed = JSON.parse(String(config.data)) as DocContentPayload;
          submittedPayloads.push(parsed);
          const created: DocContent = {
            id: ++nextId,
            title: parsed.title,
            slug: parsed.slug ?? "generated",
            content: parsed.content,
            doc_version_id: parsed.doc_group_id === 22 ? 2 : 1,
            doc_group_id: parsed.doc_group_id,
            sort_order: parsed.sort_order,
            is_active: parsed.is_active,
            created_at: "2026-12-15T00:00:00Z",
            updated_at: "2026-12-15T00:00:00Z",
          };
          contents.push(created);
          return {
            data: { status: true, message: "Created", data: created },
            status: 201,
            statusText: "Created",
            headers: new AxiosHeaders(),
            config,
          };
        }
        throw new Error(`Unexpected API call: ${config.url}`);
      },
    );

    const container = await renderInActivity(
      queryClient,
      <Activity mode="visible">
        <DocContentForm mode="create" />
      </Activity>,
    );

    // Fill out first doc content completely
    const firstControls = getFormControls(container);
    await act(async () => {
      setNativeInputValue(firstControls.titleInput, "First Documentation Page");
      setNativeSelectValue(firstControls.versionSelect, "2");
      setNativeInputValue(firstControls.sortInput, "7");
      firstControls.activeCheckbox.click();
    });
    await insertContentIntoEditor(container, "First Page Note");

    assert.equal(firstControls.titleInput.value, "First Documentation Page");
    assert.equal(firstControls.slugInput.value, "first-documentation-page");
    assert.equal(firstControls.versionSelect.value, "2");
    assert.equal(firstControls.groupSelect.value, "22");
    assert.equal(firstControls.sortInput.value, "7");
    assert.equal(firstControls.activeCheckbox.checked, false);

    // Submit first doc content
    await act(async () => {
      firstControls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    assert.equal(submittedPayloads.length, 1);
    assert.equal(submittedPayloads[0].title, "First Documentation Page");
    assert.equal(submittedPayloads[0].doc_group_id, 22);
    assert.equal(submittedPayloads[0].sort_order, 7);
    assert.equal(submittedPayloads[0].is_active, false);
    assert.match(submittedPayloads[0].content, /First Page Note/);

    // Simulate Next.js Cache Components hiding /create inside <Activity mode="hidden">
    // on router.push("/admin/docs/contents"), then immediately reopening /create.
    await rerenderInActivity(
      queryClient,
      <Activity mode="hidden">
        <DocContentForm mode="create" />
      </Activity>,
    );
    await rerenderInActivity(
      queryClient,
      <Activity mode="visible">
        <DocContentForm mode="create" />
      </Activity>,
    );

    const secondControls = getFormControls(container);
    assert.equal(secondControls.titleInput.value, "");
    assert.equal(secondControls.slugInput.value, "");
    assert.equal(secondControls.versionSelect.value, "1");
    assert.equal(secondControls.groupSelect.value, "11");
    assert.equal(secondControls.sortInput.value, "0");
    assert.equal(secondControls.activeCheckbox.checked, true);
    const editorCalloutLabel = secondControls.editorElement.querySelector<HTMLInputElement>(
      'input[aria-label="Callout label"]',
    );
    assert.equal(
      editorCalloutLabel,
      null,
      "Expected previous RichTextEditor callout/content to be cleared",
    );
    assert.equal(
      secondControls.editorElement.textContent?.includes("First Page Note"),
      false,
      "Expected previous RichTextEditor content to be cleared",
    );

    // Submitting without writing new body content must fail client-side content validation
    await act(async () => {
      setNativeInputValue(secondControls.titleInput, "Second Page");
    });
    await act(async () => {
      secondControls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    assert.ok(
      container.textContent?.includes("Content is required."),
      "Expected Content is required validation on blank second visit",
    );
    assert.equal(submittedPayloads.length, 1);

    // Now write new body content and verify creating a second doc content works cleanly
    await insertContentIntoEditor(container, "Second Page Note");
    await act(async () => {
      secondControls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    assert.equal(submittedPayloads.length, 2);
    assert.equal(submittedPayloads[1].title, "Second Page");
    assert.equal(submittedPayloads[1].slug, "second-page");
    assert.equal(submittedPayloads[1].doc_group_id, 11);
    assert.equal(submittedPayloads[1].sort_order, 0);
    assert.equal(submittedPayloads[1].is_active, true);
    assert.match(submittedPayloads[1].content, /Second Page Note/);
    assert.equal(
      submittedPayloads[1].content.includes("First Page Note"),
      false,
    );
  });

  it("preserves user input when creation fails, clears errors after retry success, and preserves mid-draft Activity state", async () => {
    const queryClient = setupQueryClient();
    let shouldFail = true;

    apiClient.defaults.adapter = createMockDocsAdapter(async (config) => {
      if (config.url?.endsWith("/admin/docs/contents/create")) {
        const parsed = JSON.parse(String(config.data)) as DocContentPayload;
        if (shouldFail) {
          throw createValidationError(config, "The slug has already been taken.", {
            slug: ["The slug has already been taken."],
          });
        }
        return {
          data: {
            status: true,
            message: "Created",
            data: {
              id: 201,
              title: parsed.title,
              slug: parsed.slug ?? "fixed-slug",
              content: parsed.content,
              doc_version_id: 1,
              doc_group_id: parsed.doc_group_id,
              sort_order: parsed.sort_order,
              is_active: parsed.is_active,
              created_at: "2026-12-15T00:00:00Z",
              updated_at: "2026-12-15T00:00:00Z",
            },
          },
          status: 201,
          statusText: "Created",
          headers: new AxiosHeaders(),
          config,
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    });

    const container = await renderInActivity(
      queryClient,
      <Activity mode="visible">
        <DocContentForm mode="create" />
      </Activity>,
    );

    const controls = getFormControls(container);
    await act(async () => {
      setNativeInputValue(controls.titleInput, "Draft Page");
      setNativeInputValue(controls.slugInput, "duplicate-slug");
    });
    await insertContentIntoEditor(container, "Draft Body");

    // Mid-draft navigation away & back WITHOUT submitting should preserve the draft
    await rerenderInActivity(
      queryClient,
      <Activity mode="hidden">
        <DocContentForm mode="create" />
      </Activity>,
    );
    await rerenderInActivity(
      queryClient,
      <Activity mode="visible">
        <DocContentForm mode="create" />
      </Activity>,
    );
    const resumedControls = getFormControls(container);
    assert.equal(resumedControls.titleInput.value, "Draft Page");
    assert.equal(resumedControls.slugInput.value, "duplicate-slug");
    const resumedCalloutLabel = resumedControls.editorElement.querySelector<HTMLInputElement>(
      'input[aria-label="Callout label"]',
    );
    assert.equal(resumedCalloutLabel?.value, "Draft Body");

    // Failed submit preserves input and displays API error
    await act(async () => {
      resumedControls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    assert.ok(
      container.textContent?.includes("The slug has already been taken."),
      "Expected API error to render",
    );
    assert.equal(resumedControls.titleInput.value, "Draft Page");
    assert.equal(resumedControls.slugInput.value, "duplicate-slug");

    // Fix slug, succeed, hide, re-open -> both form and stale error must be cleared
    shouldFail = false;
    await act(async () => {
      setNativeInputValue(resumedControls.slugInput, "unique-slug");
    });
    await act(async () => {
      resumedControls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    await rerenderInActivity(
      queryClient,
      <Activity mode="hidden">
        <DocContentForm mode="create" />
      </Activity>,
    );
    await rerenderInActivity(
      queryClient,
      <Activity mode="visible">
        <DocContentForm mode="create" />
      </Activity>,
    );

    const freshControls = getFormControls(container);
    assert.equal(freshControls.titleInput.value, "");
    assert.equal(freshControls.slugInput.value, "");
    assert.equal(
      container.textContent?.includes("The slug has already been taken."),
      false,
      "Expected previous API error to be cleared",
    );
  });

  it("keeps edit mode behavior intact", async () => {
    const queryClient = setupQueryClient();
    const updatedPayloads: Array<DocContentPayload & { id?: number }> = [];

    apiClient.defaults.adapter = createMockDocsAdapter(async (config) => {
      if (config.url?.endsWith("/admin/docs/contents/55/update")) {
        const parsed = JSON.parse(String(config.data)) as DocContentPayload;
        updatedPayloads.push(parsed);
        return {
          data: {
            status: true,
            message: "Updated",
            data: {
              id: 55,
              title: parsed.title,
              slug: parsed.slug ?? "existing-page",
              content: parsed.content,
              doc_version_id: 2,
              doc_group_id: parsed.doc_group_id,
              sort_order: parsed.sort_order,
              is_active: parsed.is_active,
              created_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-15T00:00:00Z",
            },
          },
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
          config,
        };
      }
      throw new Error(`Unexpected API call: ${config.url}`);
    });

    const existing: DocContent = {
      id: 55,
      title: "Existing Page",
      slug: "existing-page",
      content: "Existing body copy",
      doc_version_id: 2,
      doc_group_id: 22,
      sort_order: 3,
      is_active: false,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };

    const container = await renderInActivity(
      queryClient,
      <DocContentForm key={existing.id} mode="edit" initialContent={existing} />,
    );

    const controls = getFormControls(container);
    assert.equal(controls.titleInput.value, "Existing Page");
    assert.equal(controls.slugInput.value, "existing-page");
    assert.equal(controls.versionSelect.value, "2");
    assert.equal(controls.groupSelect.value, "22");
    assert.equal(controls.sortInput.value, "3");
    assert.equal(controls.activeCheckbox.checked, false);

    await act(async () => {
      setNativeInputValue(controls.titleInput, "Existing Page Updated");
    });
    await act(async () => {
      controls.form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    assert.equal(updatedPayloads.length, 1);
    assert.equal(updatedPayloads[0].title, "Existing Page Updated");
    assert.equal(updatedPayloads[0].doc_group_id, 22);
    assert.equal(updatedPayloads[0].sort_order, 3);
    assert.equal(updatedPayloads[0].is_active, false);
  });
});
