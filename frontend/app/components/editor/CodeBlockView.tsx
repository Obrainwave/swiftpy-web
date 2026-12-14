import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import type { NodeView } from "@tiptap/pm/view";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { php } from "@codemirror/lang-php";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";

export const codeLanguages = [
  "plaintext",
  "python",
  "javascript",
  "typescript",
  "tsx",
  "jsx",
  "php",
  "java",
  "c",
  "cpp",
  "csharp",
  "go",
  "rust",
  "sql",
  "bash",
  "json",
  "html",
  "css",
];

function languageExtension(language: string) {
  switch (language) {
    case "python":
      return python();
    case "javascript":
    case "typescript":
    case "tsx":
    case "jsx":
      return javascript({
        jsx: language === "jsx" || language === "tsx",
        typescript: language === "typescript" || language === "tsx",
      });
    case "html":
      return html();
    case "css":
      return css();
    case "json":
      return json();
    case "php":
      return php();
    case "java":
      return java();
    case "c":
    case "cpp":
    case "csharp":
      return cpp();
    case "rust":
      return rust();
    case "sql":
      return sql();
    default:
      return [];
  }
}

interface TextChange {
  from: number;
  to: number;
  text: string;
}

/** Compute the minimal single-range change between two strings so CodeMirror preserves cursor/history. */
export function computeTextChange(
  oldValue: string,
  newValue: string
): TextChange | null {
  if (oldValue === newValue) return null;

  let start = 0;
  let oldEnd = oldValue.length;
  let newEnd = newValue.length;

  while (
    start < oldEnd &&
    start < newEnd &&
    oldValue.charCodeAt(start) === newValue.charCodeAt(start)
  ) {
    start += 1;
  }

  while (
    oldEnd > start &&
    newEnd > start &&
    oldValue.charCodeAt(oldEnd - 1) === newValue.charCodeAt(newEnd - 1)
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  return {
    from: start,
    to: oldEnd,
    text: newValue.slice(start, newEnd),
  };
}

interface CreateCodeBlockNodeViewProps {
  node: ProseMirrorNode;
  getPos: () => number | undefined;
  editor: Editor;
}

class CodeMirrorBlockNodeView implements NodeView {
  dom: HTMLDivElement;
  private node: ProseMirrorNode;
  private getPos: () => number | undefined;
  private editor: Editor;
  private cm: EditorView;
  private languageCompartment = new Compartment();
  private selectEl: HTMLSelectElement;
  private updating = false;
  private destroyed = false;
  private focusFrameId: number | null = null;

  constructor({ node, getPos, editor }: CreateCodeBlockNodeViewProps) {
    this.node = node;
    this.getPos = getPos;
    this.editor = editor;

    this.dom = document.createElement("div");
    this.dom.className =
      "my-4 overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-2xs";
    this.dom.setAttribute("contenteditable", "false");

    const header = document.createElement("div");
    header.className =
      "flex items-center justify-between gap-2 border-b border-border bg-background-alt/70 px-4 py-2.5";

    this.selectEl = document.createElement("select");
    this.selectEl.setAttribute("aria-label", "Code block language");
    this.selectEl.className =
      "rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground outline-none focus:border-primary";

    const initialLanguage = (node.attrs.language as string) || "plaintext";
    for (const language of codeLanguages) {
      this.appendLanguageOption(language);
    }
    this.ensureLanguageOption(initialLanguage);
    this.selectEl.value = initialLanguage;
    this.selectEl.addEventListener("change", this.handleLanguageChange);

    const actions = document.createElement("div");
    actions.className = "flex items-center gap-1.5";

    const continueBtn = document.createElement("button");
    continueBtn.type = "button";
    continueBtn.title = "Insert paragraph below (Ctrl/Cmd + Enter)";
    continueBtn.className =
      "inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted transition hover:border-foreground/25 hover:text-foreground";
    continueBtn.textContent = "Continue below";
    continueBtn.addEventListener("click", () => {
      this.exitBlockBelow();
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.setAttribute("aria-label", "Remove code block");
    removeBtn.title = "Remove code block";
    removeBtn.className =
      "inline-flex items-center justify-center rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted transition hover:border-red-500/60 hover:text-red-500";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      this.removeBlock();
    });

    actions.append(continueBtn, removeBtn);
    header.append(this.selectEl, actions);

    const host = document.createElement("div");
    host.className = "cursor-text overflow-x-auto text-sm";

    this.dom.append(header, host);

    this.cm = new EditorView({
      state: EditorState.create({
        doc: node.textContent,
        extensions: [
          basicSetup,
          EditorView.lineWrapping,
          EditorView.theme({
            "&": {
              minHeight: "8rem",
              backgroundColor: "var(--surface)",
              color: "var(--foreground)",
            },
            ".cm-content": {
              fontFamily: "var(--font-geist-mono), monospace",
              padding: "0.85rem 1rem",
              caretColor: "var(--foreground)",
            },
            ".cm-cursor": {
              borderLeftColor: "var(--foreground)",
            },
            ".cm-gutters": {
              backgroundColor: "var(--background-alt)",
              color: "var(--foreground-muted)",
              borderRight: "1px solid var(--border)",
            },
            "&.cm-focused": { outline: "none" },
          }),
          this.languageCompartment.of(languageExtension(initialLanguage)),
          keymap.of([
            {
              key: "Mod-Enter",
              run: () => this.exitBlockBelow(),
            },
            {
              key: "ArrowUp",
              run: (cmView) => this.maybeEscapeAbove(cmView),
            },
            {
              key: "ArrowDown",
              run: (cmView) => this.maybeEscapeBelow(cmView),
            },
            {
              key: "Backspace",
              run: (cmView) => {
                if (cmView.state.doc.length > 0) return false;
                return this.convertEmptyBlockToParagraph();
              },
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged || this.updating) return;
            this.forwardUpdateToProseMirror();
          }),
        ],
      }),
      parent: host,
    });

    host.addEventListener("mousedown", (event) => {
      if (event.target === host) {
        event.preventDefault();
        this.cm.focus();
      }
    });

    this.focusFrameId = window.requestAnimationFrame(() => {
      this.focusFrameId = null;
      if (this.destroyed) return;
      const pos = this.getPos();
      if (typeof pos !== "number" || !this.editor.isFocused) return;
      const currentNode = this.editor.state.doc.nodeAt(pos);
      if (!currentNode) return;
      const { from, to } = this.editor.state.selection;
      if (from >= pos && to <= pos + currentNode.nodeSize) {
        this.cm.focus();
      }
    });
  }

  private appendLanguageOption(language: string) {
    const option = document.createElement("option");
    option.value = language;
    option.textContent = language;
    this.selectEl.appendChild(option);
  }

  private ensureLanguageOption(language: string) {
    const exists = Array.from(this.selectEl.options).some(
      (option) => option.value === language
    );
    if (!exists) {
      this.appendLanguageOption(language);
    }
  }

  private handleLanguageChange = () => {
    const pos = this.getPos();
    if (typeof pos !== "number") return;
    const nextLanguage = this.selectEl.value || "plaintext";
    const tr = this.editor.state.tr.setNodeMarkup(pos, undefined, {
      ...this.node.attrs,
      language: nextLanguage,
    });
    this.editor.view.dispatch(tr);
  };

  private forwardUpdateToProseMirror() {
    const pos = this.getPos();
    if (typeof pos !== "number") return;
    const currentNode = this.editor.state.doc.nodeAt(pos);
    if (!currentNode || currentNode.type !== this.node.type) return;

    const newText = this.cm.state.doc.toString();
    const change = computeTextChange(currentNode.textContent, newText);
    if (!change) return;

    this.updating = true;
    try {
      const start = pos + 1;
      const tr = this.editor.state.tr.replaceWith(
        start + change.from,
        start + change.to,
        change.text ? this.editor.state.schema.text(change.text) : []
      );
      this.editor.view.dispatch(tr);
    } finally {
      this.updating = false;
    }
  }

  private maybeEscapeAbove(cmView: EditorView): boolean {
    const main = cmView.state.selection.main;
    if (!main.empty || main.head > 0) return false;
    const pos = this.getPos();
    if (typeof pos !== "number") return false;

    const doc = this.editor.state.doc;
    if (pos === 0) {
      const paragraph = this.editor.state.schema.nodes.paragraph?.create();
      if (!paragraph) return false;
      const tr = this.editor.state.tr.insert(0, paragraph);
      tr.setSelection(Selection.near(tr.doc.resolve(1)));
      this.editor.view.dispatch(tr);
      this.editor.view.focus();
      return true;
    }

    const tr = this.editor.state.tr.setSelection(
      Selection.near(doc.resolve(pos), -1)
    );
    this.editor.view.dispatch(tr);
    this.editor.view.focus();
    return true;
  }

  private maybeEscapeBelow(cmView: EditorView): boolean {
    const main = cmView.state.selection.main;
    if (!main.empty || main.head < cmView.state.doc.length) return false;
    return this.exitBlockBelow();
  }

  private exitBlockBelow(): boolean {
    const pos = this.getPos();
    if (typeof pos !== "number") return false;
    const currentNode = this.editor.state.doc.nodeAt(pos);
    if (!currentNode) return false;

    const afterPos = pos + currentNode.nodeSize;
    const nextNode = this.editor.state.doc.nodeAt(afterPos);

    if (nextNode && nextNode.isTextblock) {
      return this.editor.chain().focus(afterPos + 1).run();
    }

    return this.editor
      .chain()
      .insertContentAt(afterPos, { type: "paragraph" })
      .focus(afterPos + 1)
      .run();
  }

  private convertEmptyBlockToParagraph(): boolean {
    const pos = this.getPos();
    if (typeof pos !== "number") return false;
    const currentNode = this.editor.state.doc.nodeAt(pos);
    const paragraphType = this.editor.state.schema.nodes.paragraph;
    if (!currentNode || !paragraphType) return false;

    const tr = this.editor.state.tr.replaceWith(
      pos,
      pos + currentNode.nodeSize,
      paragraphType.create()
    );
    tr.setSelection(Selection.near(tr.doc.resolve(pos + 1)));
    this.editor.view.dispatch(tr);
    this.editor.view.focus();
    return true;
  }

  private removeBlock() {
    const pos = this.getPos();
    if (typeof pos !== "number") return;
    const currentNode = this.editor.state.doc.nodeAt(pos);
    if (!currentNode) return;

    const tr = this.editor.state.tr.delete(pos, pos + currentNode.nodeSize);
    this.editor.view.dispatch(tr);
    this.editor.view.focus();
  }

  update(node: ProseMirrorNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;

    const nextLanguage = (node.attrs.language as string) || "plaintext";
    if (this.selectEl.value !== nextLanguage) {
      this.ensureLanguageOption(nextLanguage);
      this.selectEl.value = nextLanguage;
      this.cm.dispatch({
        effects: this.languageCompartment.reconfigure(
          languageExtension(nextLanguage)
        ),
      });
    }

    if (this.updating) return true;

    const currentText = this.cm.state.doc.toString();
    const change = computeTextChange(currentText, node.textContent);
    if (change) {
      this.updating = true;
      try {
        this.cm.dispatch({
          changes: {
            from: change.from,
            to: change.to,
            insert: change.text,
          },
        });
      } finally {
        this.updating = false;
      }
    }

    return true;
  }

  stopEvent(event: Event): boolean {
    return event.target instanceof globalThis.Node && this.dom.contains(event.target);
  }

  ignoreMutation(): boolean {
    return true;
  }

  destroy() {
    this.destroyed = true;
    if (this.focusFrameId !== null) {
      window.cancelAnimationFrame(this.focusFrameId);
      this.focusFrameId = null;
    }
    this.selectEl.removeEventListener("change", this.handleLanguageChange);
    this.cm.destroy();
  }
}

export function createCodeBlockNodeView(
  props: CreateCodeBlockNodeViewProps
): NodeView {
  return new CodeMirrorBlockNodeView(props);
}
