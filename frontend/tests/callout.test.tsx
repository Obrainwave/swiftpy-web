import assert from "node:assert/strict";
import { describe, it, before, afterEach } from "node:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import {
  CALLOUT_TYPES,
  CALLOUT_VARIANTS,
  parseCalloutDirectiveAttributes,
} from "../lib/editor/callout";
import { CalloutNode } from "../lib/editor/callout-node";
import {
  htmlToMarkdown,
  isLikelyMarkdown,
  markdownToHtml,
} from "../lib/editor/markdown";
import { splitPublishedHtmlBlocks } from "../lib/editor/published-blocks";
import { sanitizeHtml } from "../lib/editor/sanitize";
import {
  createSchemaEditorExtensions,
  markdownToTiptapJson,
  tiptapJsonToMarkdown,
} from "../lib/editor/tiptap-markdown";
import RichTextEditor from "../app/components/editor/RichTextEditor";
import PublishedContent from "../app/components/editor/PublishedContent";
import { DocsContent } from "../app/docs/components/DocsContent";
import { buildPageFromLiveGroupAndDoc } from "../app/docs/api/docs.data";

function createHeadlessEditor(initialMarkdown = ""): Editor {
  const element = document.createElement("div");
  document.body.appendChild(element);
  return new Editor({
    element,
    extensions: createSchemaEditorExtensions(),
    content: markdownToHtml(initialMarkdown),
  });
}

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

describe("Callout Tiptap Extension, Markdown Pipeline & Published Rendering", () => {
  let mountedRoot: Root | null = null;
  let mountedContainer: HTMLDivElement | null = null;
  const activeEditors: Editor[] = [];

  before(() => {
    ensureDomEnvironment();
  });

  afterEach(async () => {
    while (activeEditors.length > 0) {
      const ed = activeEditors.pop();
      ed?.destroy();
    }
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

  it("inserts each callout variant with sensible default labels and an empty editable paragraph", () => {
    for (const variant of CALLOUT_TYPES) {
      const editor = createHeadlessEditor("<p></p>");
      activeEditors.push(editor);

      const inserted = editor.commands.insertCallout({ type: variant });
      assert.equal(inserted, true);

      const json = editor.getJSON();
      const calloutNode = json.content?.find((node) => node.type === "callout");
      assert.ok(calloutNode, `Expected callout node for variant ${variant}`);
      assert.equal(calloutNode.attrs?.type, variant);
      assert.equal(
        calloutNode.attrs?.label,
        CALLOUT_VARIANTS[variant].defaultLabel,
      );
      assert.equal(calloutNode.content?.[0]?.type, "paragraph");
      assert.equal(editor.isActive("callout", { type: variant }), true);
    }
  });

  it("changes callout variants while updating default labels and preserving custom labels", () => {
    const editor = createHeadlessEditor();
    activeEditors.push(editor);

    editor.commands.insertCallout({ type: "info" });
    assert.equal(editor.getAttributes("callout").label, "Information");

    // Default label updates automatically when switching variant
    editor.commands.setCalloutType("warning");
    assert.equal(editor.getAttributes("callout").type, "warning");
    assert.equal(editor.getAttributes("callout").label, "Warning");

    // Custom label is preserved when switching variant
    editor.commands.updateCalloutLabel("Breaking Change");
    editor.commands.setCalloutType("tip");
    assert.equal(editor.getAttributes("callout").type, "tip");
    assert.equal(editor.getAttributes("callout").label, "Breaking Change");
  });

  it("edits labels and callout content and allows exiting to edit surrounding content", () => {
    const editor = createHeadlessEditor("<p>Intro paragraph</p>");
    activeEditors.push(editor);

    editor.commands.focus("end");
    editor.commands.insertCallout({ type: "success" });
    editor.commands.updateCalloutLabel("Deployment Verified");
    editor.commands.insertContent("All health checks passed.");

    const midJson = editor.getJSON();
    const callout = midJson.content?.find((node) => node.type === "callout");
    assert.equal(callout?.attrs?.type, "success");
    assert.equal(callout?.attrs?.label, "Deployment Verified");
    const firstParagraph = callout?.content?.[0];
    assert.equal(
      firstParagraph && "content" in firstParagraph
        ? firstParagraph.content?.[0]?.text
        : undefined,
      "All health checks passed.",
    );

    // Exit callout into trailing paragraph and write normal content after it
    assert.equal(editor.commands.exitCallout(), true);
    assert.equal(editor.isActive("callout"), false);
    editor.commands.insertContent("Continuing below the callout.");

    const finalMd = tiptapJsonToMarkdown(editor.getJSON());
    assert.match(finalMd, /^Intro paragraph/m);
    assert.match(
      finalMd,
      /:::callout\{type="success" label="Deployment Verified"\}\nAll health checks passed\.\n:::/,
    );
    assert.match(finalMd, /Continuing below the callout\.$/);
  });

  it("supports keyboard escape from empty callout via Backspace and deleting callout", () => {
    const editor = createHeadlessEditor();
    activeEditors.push(editor);

    editor.commands.insertCallout({ type: "info" });
    assert.equal(editor.isActive("callout"), true);

    // Backspace in a single-empty-paragraph callout unwraps back to paragraph
    editor.commands.keyboardShortcut("Backspace");
    assert.equal(editor.isActive("callout"), false);
    assert.equal(
      editor.getJSON().content?.some((node) => node.type === "callout"),
      false,
    );

    // Deleting a populated callout leaves valid document
    editor.commands.insertCallout({ type: "warning" });
    editor.commands.insertContent("Remove me");
    assert.equal(editor.commands.deleteCallout(), true);
    assert.equal(
      editor.getJSON().content?.some((node) => node.type === "callout"),
      false,
    );

    // ArrowUp on first-node callout inserts paragraph above; Mod-Enter exits below
    editor.commands.setContent(markdownToHtml(':::callout{type="tip" label="First"}\nBody\n:::'));
    editor.commands.focus(2);
    assert.equal(editor.commands.keyboardShortcut("ArrowUp"), true);
    assert.equal(editor.getJSON().content?.[0]?.type, "paragraph");

    const endInsideCallout =
      (editor.state.doc.nodeAt(0)?.nodeSize ?? 0) +
      (editor.state.doc.child(1)?.nodeSize ?? 0) -
      2;
    editor.commands.setTextSelection(endInsideCallout);
    assert.equal(editor.isActive("callout"), true);
    const modEnterEvent = new window.KeyboardEvent("keydown", {
      key: "Enter",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    editor.view.dom.dispatchEvent(modEnterEvent);
    assert.equal(editor.isActive("callout"), false);
  });

  it("renders interactive RichTextEditor toolbar + CalloutView for inserting, editing, changing variant, and deleting", async () => {
    const emittedValues: string[] = [];
    mountedContainer = document.createElement("div");
    document.body.appendChild(mountedContainer);
    mountedRoot = createRoot(mountedContainer);

    await act(async () => {
      mountedRoot!.render(
        <RichTextEditor
          value="Initial text"
          onChange={(md) => emittedValues.push(md)}
        />,
      );
    });

    // Open Callout dropdown in EditorToolbar
    const calloutButton = mountedContainer.querySelector<HTMLButtonElement>(
      'button[aria-label="Callout"]',
    );
    assert.ok(calloutButton, "Expected Callout button in EditorToolbar");

    await act(async () => {
      calloutButton.click();
    });

    const tipMenuItem = Array.from(
      mountedContainer.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ).find((btn) => btn.textContent?.includes("Tip"));
    assert.ok(tipMenuItem, "Expected Tip option in Callout menu");

    await act(async () => {
      tipMenuItem.click();
    });

    const labelInput = mountedContainer.querySelector<HTMLInputElement>(
      'input[aria-label="Callout label"]',
    );
    const typeSelect = mountedContainer.querySelector<HTMLSelectElement>(
      'select[aria-label="Callout type"]',
    );
    assert.ok(labelInput, "Expected editable label input in CalloutView");
    assert.ok(typeSelect, "Expected variant selector in CalloutView");
    assert.equal(typeSelect.value, "tip");
    assert.equal(labelInput.value, "Tip");

    // Edit label via CalloutView input
    await act(async () => {
      setNativeInputValue(labelInput, "Pro Hint");
    });

    // Change variant via CalloutView select (custom label preserved)
    await act(async () => {
      setNativeSelectValue(typeSelect, "warning");
    });

    const latestAfterEdit = emittedValues.at(-1) ?? "";
    assert.match(
      latestAfterEdit,
      /:::callout\{type="warning" label="Pro Hint"\}/,
    );

    // Delete callout via CalloutView button
    const deleteBtn = mountedContainer.querySelector<HTMLButtonElement>(
      'button[aria-label="Delete callout"]',
    );
    assert.ok(deleteBtn, "Expected Delete callout button");
    await act(async () => {
      deleteBtn.click();
    });

    const latestAfterDelete = emittedValues.at(-1) ?? "";
    assert.equal(latestAfterDelete.includes(":::callout"), false);
  });

  it("converts Tiptap JSON to Markdown and back cleanly (round-trip)", () => {
    const markdown = [
      "# Getting Started",
      "",
      ':::callout{type="info" label="Important"}',
      "This is an **important** note with `inline_code`.",
      ":::",
      "",
      "Regular paragraph after callout.",
    ].join("\n");

    const json = markdownToTiptapJson(markdown);
    assert.equal(json.type, "doc");
    assert.equal(json.content?.[0]?.type, "heading");
    assert.equal(json.content?.[1]?.type, "callout");
    assert.deepEqual(json.content?.[1]?.attrs, {
      type: "info",
      label: "Important",
    });
    assert.equal(json.content?.[2]?.type, "paragraph");

    const serialized = tiptapJsonToMarkdown(json);
    assert.equal(serialized, markdown);

    // Second round-trip remains stable
    const json2 = markdownToTiptapJson(serialized);
    assert.equal(tiptapJsonToMarkdown(json2), markdown);
  });

  it("supports multiple callouts in the same document", () => {
    const markdown = [
      ':::callout{type="info" label="First"}',
      "Note one.",
      ":::",
      "",
      "Between callouts.",
      "",
      ':::callout{type="warning" label="Second"}',
      "Note two.",
      ":::",
      "",
      ':::callout{type="success" label="Third"}',
      "Note three.",
      ":::",
    ].join("\n");

    const json = markdownToTiptapJson(markdown);
    const callouts = (json.content ?? []).filter(
      (node) => node.type === "callout",
    );
    assert.equal(callouts.length, 3);
    assert.deepEqual(
      callouts.map((c) => c.attrs),
      [
        { type: "info", label: "First" },
        { type: "warning", label: "Second" },
        { type: "success", label: "Third" },
      ],
    );

    const roundTripped = tiptapJsonToMarkdown(json);
    assert.match(roundTripped, /:::callout\{type="info" label="First"\}/);
    assert.match(roundTripped, /:::callout\{type="warning" label="Second"\}/);
    assert.match(roundTripped, /:::callout\{type="success" label="Third"\}/);
  });

  it("preserves nested Markdown content inside callouts including headings, lists, blockquotes, and code blocks", () => {
    const markdown = [
      ':::callout{type="tip" label="Nested Content"}',
      "### Subheading Inside Callout",
      "",
      "Paragraph with [a link](https://swiftpy.net) and *emphasis*.",
      "",
      "- First item",
      "- Second item",
      "",
      "> Quoted guideline inside callout",
      "",
      "```python",
      'print(":::")',
      "```",
      ":::",
    ].join("\n");

    const json = markdownToTiptapJson(markdown);
    const callout = json.content?.[0];
    assert.equal(callout?.type, "callout");

    const childTypes = (callout?.content ?? []).map((n) => n.type);
    assert.deepEqual(childTypes, [
      "heading",
      "paragraph",
      "bulletList",
      "blockquote",
      "codeBlock",
    ]);

    const backToMarkdown = tiptapJsonToMarkdown(json);
    assert.match(backToMarkdown, /### Subheading Inside Callout/);
    assert.match(backToMarkdown, /\[a link\]\(https:\/\/swiftpy\.net\)/);
    assert.match(backToMarkdown, /> Quoted guideline inside callout/);
    assert.match(backToMarkdown, /```python\nprint\(":::"\)\n```/);
  });

  it("handles invalid and unsafe callout attributes safely", () => {
    assert.deepEqual(
      parseCalloutDirectiveAttributes('{type="danger" label="Custom"}'),
      { type: "info", label: "Custom" },
    );
    assert.deepEqual(parseCalloutDirectiveAttributes('{type="warning"}'), {
      type: "warning",
      label: "Warning",
    });
    assert.deepEqual(
      parseCalloutDirectiveAttributes('{type="tip" label=""}'),
      { type: "tip", label: "Tip" },
    );
    assert.deepEqual(
      parseCalloutDirectiveAttributes('{broken onclick="alert(1)" type=success}'),
      { type: "success", label: "Success" },
    );

    // Invalid attributes in Tiptap JSON normalize during serialization
    const mdFromBadJson = tiptapJsonToMarkdown({
      type: "doc",
      content: [
        {
          type: "callout",
          attrs: { type: "invalid-type", label: "   " },
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Safe" }] },
          ],
        },
      ],
    });
    assert.equal(
      mdFromBadJson,
      ':::callout{type="info" label="Information"}\nSafe\n:::',
    );

    // XSS payload in HTML attribute or body is sanitized
    const sanitized = sanitizeHtml(
      '<div data-callout data-callout-type="evil" data-callout-label="Note" onclick="alert(1)" class="xss"><div data-callout-body><p><script>alert(1)</script>Safe text</p></div></div>',
    );
    assert.equal(sanitized.includes("onclick"), false);
    assert.equal(sanitized.includes("<script>"), false);
    assert.equal(sanitized.includes('data-callout-type="info"'), true);
    assert.equal(sanitized.includes("Safe text"), true);
  });

  it("handles malformed Markdown safely without crashing or swallowing documents", () => {
    // Unclosed callout stays normal text and does not eat trailing sections
    const unclosed = [
      ':::callout{type="warning" label="Unclosed"}',
      "Paragraph inside unclosed directive",
      "",
      "## Trailing Section",
    ].join("\n");

    const unclosedJson = markdownToTiptapJson(unclosed);
    assert.equal(
      unclosedJson.content?.some((node) => node.type === "callout"),
      false,
    );
    assert.equal(
      unclosedJson.content?.some(
        (node) =>
          node.type === "heading" &&
          node.content?.[0]?.text === "Trailing Section",
      ),
      true,
    );

    // Empty body callout still produces valid schema node with empty paragraph
    const emptyBody = ':::callout{type="info" label="Empty"}\n:::';
    const emptyJson = markdownToTiptapJson(emptyBody);
    assert.equal(emptyJson.content?.[0]?.type, "callout");
    assert.equal(emptyJson.content?.[0]?.content?.[0]?.type, "paragraph");

    // Unclosed brace attributes still parse safely without throwing
    const brokenBrace = ':::callout{type="tip" label="Missing brace\nBody\n:::';
    const brokenJson = markdownToTiptapJson(brokenBrace);
    assert.equal(brokenJson.content?.[0]?.type, "callout");
    assert.equal(brokenJson.content?.[0]?.attrs?.type, "tip");
  });

  it("does not interpret callout-like syntax inside fenced, indented, or inline code blocks", () => {
    const markdown = [
      "Use inline `` `:::callout{type=\"warning\" label=\"Inline\"}` `` safely.",
      "",
      "```markdown",
      ':::callout{type="info" label="Inside Fence"}',
      "Not a callout node",
      ":::",
      "```",
      "",
      '    :::callout{type="tip" label="Indented"}',
      "    Not a callout node either",
      "    :::",
    ].join("\n");

    const html = markdownToHtml(markdown);
    assert.equal(html.includes("data-callout="), false);

    const json = markdownToTiptapJson(markdown);
    assert.equal(
      json.content?.some((node) => node.type === "callout"),
      false,
    );
    assert.equal(
      json.content?.some((node) => node.type === "codeBlock"),
      true,
    );

    // Escaped callout-like literal inside paragraph stays a paragraph
    const editor = createHeadlessEditor();
    activeEditors.push(editor);
    editor.commands.setContent(
      '<p>:::callout{type="info" label="Literal"}</p>',
    );
    const md = htmlToMarkdown(editor.getHTML());
    assert.equal(markdownToTiptapJson(md).content?.[0]?.type, "paragraph");

    // Paste detection recognizes raw callout Markdown
    assert.equal(
      isLikelyMarkdown(':::callout{type="info" label="Note"}\nHi\n:::'),
      true,
    );
  });

  it("renders callouts cleanly in published docs and PublishedContent without raw :::callout syntax", async () => {
    const markdown = [
      "## Configuration",
      "",
      ':::callout{type="warning" label="Production Secret"}',
      "Never commit `.env` secrets.",
      "",
      "```bash",
      "chmod 600 .env",
      "```",
      ":::",
    ].join("\n");

    // 1. Docs pipeline (buildPageFromLiveGroupAndDoc + DocsContent)
    const docPage = buildPageFromLiveGroupAndDoc(
      {
        id: 1,
        name: "Core",
        slug: "core",
        doc_version_id: 1,
        parent_id: null,
        description: null,
        sort_order: 0,
        icon: "book-open",
        image: null,
        example_link: null,
      },
      {
        id: 10,
        title: "Environment",
        slug: "environment",
        content: markdown,
        doc_version_id: 1,
        doc_group_id: 1,
      },
    );

    assert.ok(docPage.renderedHtml);
    const segments = splitPublishedHtmlBlocks(docPage.renderedHtml);
    const calloutSegment = segments.find((seg) => seg.kind === "callout");
    assert.ok(calloutSegment && calloutSegment.kind === "callout");
    assert.equal(calloutSegment.calloutType, "warning");
    assert.equal(calloutSegment.label, "Production Secret");
    assert.equal(
      calloutSegment.segments.some((seg) => seg.kind === "code"),
      true,
      "Expected nested code block inside published callout segment",
    );

    const docsHtml = renderToStaticMarkup(
      <DocsContent
        doc={docPage}
        versions={[{ id: 1, version: "v1.0.0", slug: "v1.0.0", label: "Latest" }]}
        selectedVersionSlug="v1.0.0"
        onSelectVersion={() => {}}
        onSelectDoc={() => {}}
        prevDoc={null}
        nextDoc={null}
      />,
    );
    assert.equal(docsHtml.includes(":::callout"), false);
    assert.equal(docsHtml.includes("Production Secret"), true);
    assert.equal(docsHtml.includes('data-callout-type="warning"'), true);
    assert.equal(docsHtml.includes('role="note"'), true);
    assert.equal(docsHtml.includes('aria-hidden="true"'), true);
    assert.equal(
      docsHtml.replace(/<[^>]+>/g, "").includes("chmod 600 .env"),
      true,
    );

    // 2. Standalone PublishedContent server renderer (Shiki + sanitizeHtml)
    const publishedElement = await PublishedContent({ markdown });
    const publishedHtml = renderToStaticMarkup(publishedElement);
    assert.equal(publishedHtml.includes(":::callout"), false);
    assert.equal(publishedHtml.includes("Production Secret"), true);
    assert.equal(publishedHtml.includes('data-callout-type="warning"'), true);
    assert.equal(publishedHtml.includes("swiftpy-callout-warning"), true);
    assert.equal(publishedHtml.includes("data-code-block"), true);

    // 3. Direct markdownToHtml output (used by BlogPostDetail / ApiReferenceClient / CodeExampleDetailClient)
    const directHtml = markdownToHtml(markdown);
    assert.equal(directHtml.includes(":::callout"), false);
    assert.equal(directHtml.includes('data-callout-icon="warning"'), true);
    assert.equal(directHtml.includes("data-callout-label-text"), true);
    assert.equal(directHtml.includes("Production Secret"), true);
  });

  it("keeps StarterKit base extensions intact alongside CalloutNode", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: [StarterKit, CalloutNode],
      content: "<p>Hello</p>",
    });
    activeEditors.push(editor);
    assert.equal(editor.getText(), "Hello");
  });
});
