import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import ApiReferenceClient from "../app/admin/api-reference/ApiReferenceClient";
import CodeExamplesClient from "../app/admin/code-examples/CodeExamplesClient";
import PublicApiReferenceClient from "../app/api-reference/components/ApiReferenceClient";
import PublicCodeExampleDetailClient from "../app/code-examples/components/CodeExampleDetailClient";
import PublicCodeExamplesClient from "../app/code-examples/components/CodeExamplesClient";
import { PublishedCodeBlock } from "../app/components/editor/PublishedCodeBlock";
import type {
  ApiReference,
  CodeExample,
  DocContent,
  DocVersion,
} from "../app/admin/docs/types/docs.type";

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

function setNativeTextAreaValue(textarea: HTMLTextAreaElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value",
  );
  descriptor?.set?.call(textarea, value);
  textarea.dispatchEvent(new window.Event("input", { bubbles: true }));
}

function setNativeInputValue(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  );
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
}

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
];

const SAMPLE_CONTENTS: DocContent[] = [
  {
    id: 10,
    title: "Routing & Requests",
    slug: "routing-requests",
    content: "# Routing",
    doc_version_id: 1,
    doc_group_id: 1,
    sort_order: 1,
    is_active: true,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
];

const SAMPLE_CODE_EXAMPLE: CodeExample = {
  id: 101,
  doc_id: 10,
  author_id: 1,
  title: "Async Router Endpoint",
  slug: "async-router-endpoint",
  icon: "code",
  code: 'from swiftpy import SwiftPy\n\napp = SwiftPy()\nreturn {"ok": True}',
  content:
    "Run the development server:\n\n```bash\nswiftpy run main.py\n```\n",
  github_url: "https://github.com/swiftpy/examples",
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  doc: SAMPLE_CONTENTS[0],
};

const SAMPLE_API_REFERENCE: ApiReference = {
  id: 202,
  doc_id: 10,
  author_id: 1,
  name: "Request",
  slug: "request",
  description: "Represents an incoming HTTP request.",
  class_name: "swiftpy.http.request.Request",
  namespace: "swiftpy.http.request",
  import_file: "from swiftpy.http.request import Request",
  is_active: true,
  since_version: "v1.0",
  quick_example:
    "```python\nfrom swiftpy.http.request import Request\n\ndef handler(req: Request):\n    return req.method\n```",
  constructor_signature: "Request(scope: dict[str, Any])",
  constructor_description: "Creates a Request wrapper around ASGI scope.",
  properties: "| Name | Description |\n| --- | --- |\n| `method` | HTTP method string. |",
  methods: "| Name | Description |\n| --- | --- |\n| `json()` | Parse request JSON body. |",
  validation: "Validates UTF-8 request paths.",
  examples:
    "Use inside a route:\n\n```python\nasync def index(request: Request):\n    return await request.json()\n```",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  doc: SAMPLE_CONTENTS[0],
};

describe("Admin Docs-Styled Code Block Rendering", () => {
  let mountedRoot: Root | null = null;
  let mountedContainer: HTMLDivElement | null = null;
  let activeQueryClient: QueryClient | null = null;
  const originalClipboard = navigator.clipboard;

  before(() => {
    ensureDomEnvironment();
    const g = globalThis as Record<string, unknown>;
    if (typeof g.Window === "undefined" && typeof window !== "undefined") {
      g.Window = window.Window;
    }
    if (typeof g.IntersectionObserver === "undefined") {
      g.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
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
    activeQueryClient?.clear();
    activeQueryClient = null;
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    });
  });

  async function renderWithQuery(ui: ReactElement): Promise<HTMLDivElement> {
    activeQueryClient = createTestQueryClient();
    activeQueryClient.setQueryData(["admin-docs", "versions"], SAMPLE_VERSIONS);
    activeQueryClient.setQueryData(["admin-docs", "contents"], SAMPLE_CONTENTS);
    activeQueryClient.setQueryData(
      ["admin-docs", "code-examples"],
      [SAMPLE_CODE_EXAMPLE],
    );
    activeQueryClient.setQueryData(
      ["admin-docs", "api-references"],
      [SAMPLE_API_REFERENCE],
    );
    activeQueryClient.setQueryData(
      ["public-docs", "groups"],
      [],
    );
    activeQueryClient.setQueryData(
      ["public-api-references"],
      [SAMPLE_API_REFERENCE],
    );
    activeQueryClient.setQueryData(
      ["public-code-examples"],
      [SAMPLE_CODE_EXAMPLE],
    );
    activeQueryClient.setQueryData(
      ["public-code-examples", SAMPLE_CODE_EXAMPLE.slug],
      SAMPLE_CODE_EXAMPLE,
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    mountedContainer = container;
    mountedRoot = createRoot(container);

    await act(async () => {
      mountedRoot?.render(
        <QueryClientProvider client={activeQueryClient!}>
          {ui}
        </QueryClientProvider>,
      );
    });

    return container;
  }

  it("renders CodeExamplesClient table rows with PublishedCodeBlock (header, Python highlighting, Copy button)", async () => {
    let copiedText = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          copiedText = value;
        },
      },
      configurable: true,
    });

    const container = await renderWithQuery(<CodeExamplesClient />);

    const codeCard = container.querySelector("table td .rounded-xl.border.bg-surface");
    assert.ok(codeCard, "Expected table row to render PublishedCodeBlock surface container");
    assert.ok(
      codeCard.textContent?.includes("Python"),
      "Expected Python header label inside table code block",
    );

    const copyBtn = Array.from(codeCard.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Copy code"),
    );
    assert.ok(copyBtn, "Expected Copy code button inside PublishedCodeBlock header");

    const pre = codeCard.querySelector("pre");
    assert.ok(pre, "Expected <pre> inside PublishedCodeBlock");
    assert.ok(pre.querySelector("code"), "Expected highlighted <code> inside <pre>");
    assert.ok(
      pre.querySelectorAll("span").length > 0,
      "Expected syntax highlighting token spans in Python snippet",
    );

    await act(async () => {
      copyBtn.click();
      await Promise.resolve();
    });

    assert.equal(copiedText, SAMPLE_CODE_EXAMPLE.code);
    assert.ok(
      codeCard.textContent?.includes("Copied"),
      "Expected Copy button state to switch to Copied",
    );
  });

  it("opens Docs-styled preview modal and live form previews in CodeExamplesClient", async () => {
    const container = await renderWithQuery(<CodeExamplesClient />);

    const previewRowBtn = container.querySelector(
      'button[aria-label="Preview Async Router Endpoint"]',
    ) as HTMLButtonElement | null;
    assert.ok(previewRowBtn, "Expected Preview row button");

    await act(async () => {
      previewRowBtn.click();
    });

    const dialog = container.querySelector('section[role="dialog"]');
    assert.ok(dialog, "Expected Preview modal dialog to open");
    assert.ok(
      dialog.textContent?.includes("Explanation"),
      "Expected explanation section inside preview modal",
    );
    assert.ok(
      dialog.textContent?.includes("BASH") && dialog.textContent?.includes("swiftpy run main.py"),
      "Expected fenced bash code block inside content to render as PublishedCodeBlock",
    );

    const editFromPreviewBtn = Array.from(dialog.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Edit example"),
    );
    assert.ok(editFromPreviewBtn, "Expected Edit example button in preview modal");

    await act(async () => {
      editFromPreviewBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    const editDialog = container.querySelector('section[role="dialog"]');
    assert.ok(editDialog, "Expected Edit Code Example modal dialog");
    assert.ok(editDialog.textContent?.includes("Edit code example"));

    const toggleCodePreview = Array.from(editDialog.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Docs preview"),
    );
    assert.ok(toggleCodePreview, "Expected Docs preview toggle button for Code field");

    const codeTextarea = editDialog.querySelector(
      "#code-example-code-input",
    ) as HTMLTextAreaElement | null;
    assert.ok(codeTextarea?.required, "Expected required Code textarea to stay mounted");

    await act(async () => {
      toggleCodePreview.click();
    });

    assert.ok(
      editDialog.textContent?.includes("Docs code block preview"),
      "Expected live Docs code block preview container to render",
    );

    await act(async () => {
      setNativeTextAreaValue(codeTextarea, "def ping():\n    return 'pong'");
    });

    assert.ok(
      editDialog.textContent?.includes("ping") && editDialog.textContent?.includes("'pong'"),
      "Expected live PublishedCodeBlock preview to reflect updated code",
    );
  });

  it("renders Docs-styled code blocks in ApiReferenceClient preview modal and preserves FormData during form Docs preview", async () => {
    const container = await renderWithQuery(<ApiReferenceClient />);

    const previewBtn = container.querySelector(
      'button[aria-label="Preview Request"]',
    ) as HTMLButtonElement | null;
    assert.ok(previewBtn, "Expected Preview Request button");

    await act(async () => {
      previewBtn.click();
    });

    const previewDialog = container.querySelector('section[role="dialog"]');
    assert.ok(previewDialog, "Expected API reference preview modal");

    const copyButtons = Array.from(previewDialog.querySelectorAll("button")).filter((btn) =>
      btn.textContent?.includes("Copy code"),
    );
    assert.ok(
      copyButtons.length >= 4,
      `Expected Import, Quick example, Constructor, and Examples code blocks with Copy code buttons (got ${copyButtons.length})`,
    );
    assert.ok(previewDialog.textContent?.includes("Request(scope: dict[str, Any])"));
    assert.ok(previewDialog.textContent?.includes("await request.json()"));

    const editFromPreviewBtn = Array.from(previewDialog.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Edit reference"),
    );
    assert.ok(editFromPreviewBtn, "Expected Edit reference button in preview modal");

    await act(async () => {
      editFromPreviewBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    const formDialog = container.querySelector('section[role="dialog"]');
    assert.ok(formDialog, "Expected Edit API Reference modal dialog");
    assert.ok(formDialog.textContent?.includes("Edit API reference"));

    const editorCodeCard = formDialog
      .querySelector('.rich-text-editor select[aria-label="Code block language"]')
      ?.closest('[contenteditable="false"]') as HTMLElement | null;
    assert.ok(editorCodeCard, "Expected RichTextEditor CodeBlockView element");
    assert.ok(
      editorCodeCard.className.includes("bg-surface") &&
        editorCodeCard.className.includes("border-border"),
      "Expected RichTextEditor CodeBlockView to use light/theme bg-surface & border-border",
    );
    assert.ok(
      !editorCodeCard.className.includes("bg-slate-900"),
      "Did not expect hardcoded black bg-slate-900 on RichTextEditor CodeBlockView",
    );

    const constructorInput = formDialog.querySelector(
      'input[name="constructor_signature"]',
    ) as HTMLInputElement | null;
    assert.ok(constructorInput, "Expected constructor_signature input");

    const constructorToggle = constructorInput.parentElement?.querySelector(
      'button[aria-expanded="false"]',
    ) as HTMLButtonElement | null;
    assert.ok(constructorToggle, "Expected Constructor signature Docs preview toggle");

    await act(async () => {
      constructorToggle.click();
      setNativeInputValue(constructorInput, "Request(scope: dict, receive=None)");
    });

    assert.ok(
      formDialog.textContent?.includes("Request(scope: dict, receive=None)"),
      "Expected live Constructor PublishedCodeBlock preview to update",
    );

    const examplesTabs = formDialog.querySelector(
      'div[role="tablist"][aria-label="Examples (Markdown) view mode"]',
    );
    assert.ok(examplesTabs, "Expected Examples (Markdown) Write / Docs preview tablist");

    const examplesPreviewTab = examplesTabs.querySelectorAll('button[role="tab"]')[1] as HTMLButtonElement;
    await act(async () => {
      examplesPreviewTab.click();
    });

    assert.ok(
      formDialog.textContent?.includes("await request.json()") &&
        Array.from(formDialog.querySelectorAll("button")).some((btn) =>
          btn.textContent?.includes("Copy code"),
        ),
      "Expected Examples Docs preview tab to render fenced code as PublishedCodeBlock",
    );

    const form = formDialog.querySelector("form");
    assert.ok(form, "Expected modal form element");
    const submitted = new window.FormData(form);
    assert.equal(
      submitted.get("examples"),
      SAMPLE_API_REFERENCE.examples,
      "Expected examples field to remain intact in FormData while Docs preview tab is active",
    );
    assert.equal(
      submitted.get("constructor_signature"),
      "Request(scope: dict, receive=None)",
    );
  });

  it("renders public ApiReferenceClient with Docs PublishedCodeBlock styling and no black pre wrappers", async () => {
    const container = await renderWithQuery(
      <PublicApiReferenceClient slug={SAMPLE_API_REFERENCE.slug} />,
    );

    const copyButtons = Array.from(container.querySelectorAll("button")).filter((btn) =>
      btn.textContent?.includes("Copy code"),
    );
    assert.ok(
      copyButtons.length >= 3,
      `Expected Quick example, Constructor, and Examples to use PublishedCodeBlock (got ${copyButtons.length} Copy code buttons)`,
    );
    assert.equal(
      container.querySelectorAll(".published-content pre").length,
      0,
      "Expected all fenced code blocks to be extracted into PublishedCodeBlock instead of raw .published-content pre",
    );
    assert.ok(
      container.textContent?.includes("Request(scope: dict[str, Any])") &&
        container.textContent?.includes("await request.json()"),
    );
  });

  it("renders public CodeExamplesClient cards and CodeExampleDetailClient explanation with Docs PublishedCodeBlock", async () => {
    const listContainer = await renderWithQuery(<PublicCodeExamplesClient />);

    const card = listContainer.querySelector(`#example-${SAMPLE_CODE_EXAMPLE.slug}`);
    assert.ok(card, "Expected public code example card");
    assert.ok(
      !card.innerHTML.includes("bg-foreground"),
      "Did not expect dark bg-foreground pre block inside ExampleCard",
    );
    assert.ok(
      card.textContent?.includes("Python") && card.textContent?.includes("Copy code"),
      "Expected ExampleCard to use PublishedCodeBlock header",
    );

    await act(async () => {
      mountedRoot?.unmount();
    });
    mountedContainer?.remove();
    mountedRoot = null;
    mountedContainer = null;

    const detailContainer = await renderWithQuery(
      <PublicCodeExampleDetailClient slug={SAMPLE_CODE_EXAMPLE.slug} />,
    );

    const copyButtons = Array.from(detailContainer.querySelectorAll("button")).filter((btn) =>
      btn.textContent?.includes("Copy code"),
    );
    assert.ok(
      copyButtons.length >= 2,
      `Expected both Code and Explanation code blocks on detail page to use PublishedCodeBlock (got ${copyButtons.length})`,
    );
    assert.ok(
      detailContainer.textContent?.includes("BASH") &&
        detailContainer.textContent?.includes("swiftpy run main.py"),
    );
    assert.equal(
      detailContainer.querySelectorAll(".published-content pre").length,
      0,
      "Expected Explanation fenced code blocks to render as PublishedCodeBlock",
    );
  });

  it("syntax-highlights non-Python languages in PublishedCodeBlock while preserving Python and plaintext", async () => {
    const samples: Array<{ language: string; code: string; expectedText: string }> = [
      {
        language: "python",
        code: '@app.get("/health")\nasync def health():\n    return {"ok": True}',
        expectedText: "health",
      },
      {
        language: "typescript",
        code: 'const pattern = "/* keep literal */";\n/* block comment */\nexport async function fetchUser(id: number): Promise<User> {\n  return api.get(`/users/${id}`);\n}',
        expectedText: "fetchUser",
      },
      {
        language: "json",
        code: '{\n  "status": true,\n  "count": 42,\n  "name": "swiftpy"\n}',
        expectedText: '"swiftpy"',
      },
      {
        language: "bash",
        code: '# start server\nswiftpy run main.py --port 8000 && echo "$HOST"',
        expectedText: "--port",
      },
      {
        language: "sql",
        code: "-- active users\nSELECT id, email FROM users WHERE is_active = TRUE LIMIT 10;",
        expectedText: "SELECT",
      },
      {
        language: "html",
        code: '<!-- banner -->\n<div class="hero">Hello &amp; welcome</div>',
        expectedText: "hero",
      },
      {
        language: "css",
        code: "@media (min-width: 768px) {\n  .card { color: #e10a06; padding: 1rem; background: var(--surface); }\n}",
        expectedText: "#e10a06",
      },
      {
        language: "yaml",
        code: "# app config\nservice: swiftpy\nport: 8000\ndebug: false",
        expectedText: "service",
      },
      {
        language: "http",
        code: 'POST /api/v1/items HTTP/1.1\nContent-Type: application/json\n\n{"ok": true}',
        expectedText: "POST",
      },
      {
        language: "rust",
        code: 'pub async fn handle(req: Request) -> Result<String, Error> {\n    Ok("done".into())\n}',
        expectedText: "Request",
      },
    ];

    const container = await renderWithQuery(
      <div>
        {samples.map((sample) => (
          <div key={sample.language} data-lang={sample.language}>
            <PublishedCodeBlock snippet={sample} />
          </div>
        ))}
        <div data-lang="plaintext">
          <PublishedCodeBlock
            snippet={{ language: "plaintext", code: "plain output line" }}
          />
        </div>
      </div>,
    );

    for (const sample of samples) {
      const host = container.querySelector(`[data-lang="${sample.language}"]`);
      assert.ok(host, `Expected block for ${sample.language}`);
      assert.ok(
        host.textContent?.includes(sample.expectedText),
        `Expected ${sample.language} code text to remain intact`,
      );
      const tokenSpans = host.querySelectorAll("pre code span");
      assert.ok(
        tokenSpans.length >= 3,
        `Expected syntax highlighting spans for ${sample.language} (found ${tokenSpans.length})`,
      );
    }

    // Ensure `"/* keep literal */"` inside TS string is highlighted as a string, not a comment
    const tsHost = container.querySelector('[data-lang="typescript"]');
    const tsStringSpan = Array.from(tsHost?.querySelectorAll("pre code span") ?? []).find((span) =>
      span.textContent?.includes("/* keep literal */"),
    );
    assert.ok(
      tsStringSpan?.className.includes("emerald"),
      "Expected quoted /* literal in TypeScript to stay highlighted as a string",
    );

    // Ensure plaintext stays plain without false token coloring
    const plainHost = container.querySelector('[data-lang="plaintext"]');
    assert.equal(
      plainHost?.querySelectorAll("pre code span").length,
      0,
      "Expected plain output line in plaintext block to stay uncolored",
    );
  });
});
