import {
  Node as TipTapNode,
  mergeAttributes,
  textblockTypeInputRule,
} from "@tiptap/core";
import { createCodeBlockNodeView } from "./CodeBlockView";

const CODE_BLOCK_BACKTICK_INPUT_REGEX = /^```([a-zA-Z0-9_+-]+)?[\s\n]$/;
const CODE_BLOCK_TILDE_INPUT_REGEX = /^~~~([a-zA-Z0-9_+-]+)?[\s\n]$/;

export const CodeBlockExtension = TipTapNode.create({
  name: "codeBlock",
  content: "text*",
  marks: "",
  group: "block",
  code: true,
  defining: true,

  addAttributes() {
    return {
      language: {
        default: "plaintext",
        parseHTML: (element) => {
          const dataLang = element.getAttribute("data-language")?.trim();
          if (dataLang) return dataLang;
          const codeClass =
            element.querySelector("code")?.getAttribute("class") ?? "";
          const match = codeClass.match(/\blanguage-([\w+-]+)/);
          return match?.[1] || "plaintext";
        },
        renderHTML: (attributes) => ({
          "data-language": attributes.language || "plaintext",
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "pre", preserveWhitespace: "full" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const language =
      typeof node.attrs.language === "string" && node.attrs.language.trim()
        ? node.attrs.language.trim()
        : "plaintext";
    return [
      "pre",
      mergeAttributes(HTMLAttributes, { "data-language": language }),
      ["code", { class: `language-${language}` }, 0],
    ];
  },

  addNodeView() {
    return ({ node, getPos, editor }) =>
      createCodeBlockNodeView({ node, getPos, editor });
  },

  addCommands() {
    return {
      setCodeBlock:
        (attributes: { language?: string } = {}) =>
        ({ commands }) =>
          commands.setNode(this.name, { language: "plaintext", ...attributes }),
      toggleCodeBlock:
        (attributes: { language?: string } = {}) =>
        ({ commands }) =>
          commands.toggleNode(this.name, "paragraph", {
            language: "plaintext",
            ...attributes,
          }),
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Alt-c": () =>
        this.editor.commands.toggleCodeBlock({ language: "plaintext" }),
    };
  },

  addInputRules() {
    return [
      textblockTypeInputRule({
        find: CODE_BLOCK_BACKTICK_INPUT_REGEX,
        type: this.type,
        getAttributes: (match) => ({
          language: match[1] || "plaintext",
        }),
      }),
      textblockTypeInputRule({
        find: CODE_BLOCK_TILDE_INPUT_REGEX,
        type: this.type,
        getAttributes: (match) => ({
          language: match[1] || "plaintext",
        }),
      }),
    ];
  },
});
