import { Node as TipTapNode, findParentNode, mergeAttributes } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import {
  CALLOUT_VARIANTS,
  DEFAULT_CALLOUT_TYPE,
  type CalloutType,
  isDefaultCalloutLabel,
  normalizeCalloutLabel,
  normalizeCalloutType,
  sanitizeCalloutLabelInput,
} from "./callout";

export interface CalloutOptions {
  HTMLAttributes: Record<string, unknown>;
}

export interface InsertCalloutAttributes {
  type?: CalloutType;
  label?: string;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      /** Insert a new callout block with a sensible default label and editable empty paragraph. */
      insertCallout: (attributes?: InsertCalloutAttributes) => ReturnType;
      /** Change the variant of the active callout while preserving custom labels. */
      setCalloutType: (type: CalloutType) => ReturnType;
      /** Update the label of the active callout. */
      updateCalloutLabel: (label: string) => ReturnType;
      /** Exit the active callout into a paragraph immediately below it. */
      exitCallout: () => ReturnType;
      /** Remove the active callout block from the document. */
      deleteCallout: () => ReturnType;
    };
  }
}

export const CalloutNode = TipTapNode.create<CalloutOptions>({
  name: "callout",
  priority: 150,
  group: "block",
  content: "block+",
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  addAttributes() {
    return {
      type: {
        default: DEFAULT_CALLOUT_TYPE,
        parseHTML: (element) =>
          normalizeCalloutType(element.getAttribute("data-callout-type")),
        renderHTML: (attributes) => ({
          "data-callout-type": normalizeCalloutType(attributes.type),
        }),
      },
      label: {
        default: CALLOUT_VARIANTS[DEFAULT_CALLOUT_TYPE].defaultLabel,
        parseHTML: (element) => {
          const safeType = normalizeCalloutType(
            element.getAttribute("data-callout-type"),
          );
          const rawAttrLabel = element.getAttribute("data-callout-label");
          const headerLabel = element
            .querySelector(
              ":scope > [data-callout-header] [data-callout-label-text]",
            )
            ?.textContent;
          return normalizeCalloutLabel(rawAttrLabel ?? headerLabel, safeType);
        },
        renderHTML: (attributes) => {
          const safeType = normalizeCalloutType(attributes.type);
          return {
            "data-callout-label": normalizeCalloutLabel(
              attributes.label,
              safeType,
            ),
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-callout]",
        contentElement: (element) => {
          const body = element.querySelector(":scope > [data-callout-body]");
          return (body as HTMLElement | null) ?? element;
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const safeType = normalizeCalloutType(node.attrs.type);
    const safeLabel = normalizeCalloutLabel(node.attrs.label, safeType);

    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-callout": "",
        "data-callout-type": safeType,
        "data-callout-label": safeLabel,
        class: `swiftpy-callout swiftpy-callout-${safeType}`,
        role: "note",
      }),
      [
        "div",
        {
          "data-callout-header": "",
          class: "swiftpy-callout-header",
        },
        [
          "span",
          {
            "data-callout-icon": safeType,
            class: "swiftpy-callout-icon",
            "aria-hidden": "true",
          },
        ],
        [
          "span",
          {
            "data-callout-label-text": "",
            class: "swiftpy-callout-label",
          },
          safeLabel,
        ],
      ],
      [
        "div",
        {
          "data-callout-body": "",
          class: "swiftpy-callout-body",
        },
        0,
      ],
    ];
  },

  addCommands() {
    return {
      insertCallout:
        (attributes: InsertCalloutAttributes = {}) =>
        ({ state, tr, dispatch }) => {
          const safeType = normalizeCalloutType(attributes.type);
          const safeLabel =
            attributes.label !== undefined
              ? normalizeCalloutLabel(attributes.label, safeType)
              : CALLOUT_VARIANTS[safeType].defaultLabel;

          const calloutType = state.schema.nodes[this.name];
          const paragraphType = state.schema.nodes.paragraph;
          if (!calloutType || !paragraphType) {
            return false;
          }

          const { $from } = state.selection;
          const enclosingCallout = findParentNode(
            (node) => node.type === calloutType,
          )(state.selection);

          const calloutNode = calloutType.create(
            { type: safeType, label: safeLabel },
            paragraphType.create(),
          );

          let replaceFrom: number;
          let replaceTo: number;
          let needsTrailingParagraph = false;

          if (enclosingCallout) {
            const afterCallout =
              enclosingCallout.pos + enclosingCallout.node.nodeSize;
            replaceFrom = afterCallout;
            replaceTo = afterCallout;
            needsTrailingParagraph = afterCallout === state.doc.content.size;
          } else if ($from.depth >= 1) {
            const topLevelStart = $from.before(1);
            const topLevelEnd = $from.after(1);
            const topLevelNode = $from.node(1);
            const isEmptyParagraph =
              topLevelNode.type === paragraphType &&
              topLevelNode.content.size === 0;

            if (isEmptyParagraph) {
              replaceFrom = topLevelStart;
              replaceTo = topLevelEnd;
              needsTrailingParagraph = topLevelEnd === state.doc.content.size;
            } else {
              replaceFrom = topLevelEnd;
              replaceTo = topLevelEnd;
              needsTrailingParagraph = topLevelEnd === state.doc.content.size;
            }
          } else {
            replaceFrom = state.doc.content.size;
            replaceTo = state.doc.content.size;
            needsTrailingParagraph = true;
          }

          if (!dispatch) {
            return true;
          }

          const nodesToInsert = needsTrailingParagraph
            ? [calloutNode, paragraphType.create()]
            : [calloutNode];

          tr.replaceWith(replaceFrom, replaceTo, nodesToInsert);
          // Focus inside the callout's initial empty paragraph (callout +1, paragraph +1)
          const targetCursorPos = Math.min(
            replaceFrom + 2,
            tr.doc.content.size,
          );
          tr.setSelection(TextSelection.near(tr.doc.resolve(targetCursorPos)));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },

      setCalloutType:
        (type: CalloutType) =>
        ({ state, tr, dispatch }) => {
          const calloutType = state.schema.nodes[this.name];
          if (!calloutType) return false;

          const enclosing = findParentNode(
            (node) => node.type === calloutType,
          )(state.selection);
          if (!enclosing) return false;

          const safeType = normalizeCalloutType(type);
          const currentLabel = String(enclosing.node.attrs.label ?? "");
          const nextLabel = isDefaultCalloutLabel(currentLabel)
            ? CALLOUT_VARIANTS[safeType].defaultLabel
            : normalizeCalloutLabel(currentLabel, safeType);

          if (!dispatch) return true;

          tr.setNodeMarkup(enclosing.pos, undefined, {
            ...enclosing.node.attrs,
            type: safeType,
            label: nextLabel,
          });
          dispatch(tr);
          return true;
        },

      updateCalloutLabel:
        (label: string) =>
        ({ state, tr, dispatch }) => {
          const calloutType = state.schema.nodes[this.name];
          if (!calloutType) return false;

          const enclosing = findParentNode(
            (node) => node.type === calloutType,
          )(state.selection);
          if (!enclosing) return false;

          if (!dispatch) return true;

          tr.setNodeMarkup(enclosing.pos, undefined, {
            ...enclosing.node.attrs,
            label: sanitizeCalloutLabelInput(label),
          });
          dispatch(tr);
          return true;
        },

      exitCallout:
        () =>
        ({ state, tr, dispatch }) => {
          const calloutType = state.schema.nodes[this.name];
          const paragraphType = state.schema.nodes.paragraph;
          if (!calloutType || !paragraphType) return false;

          const enclosing = findParentNode(
            (node) => node.type === calloutType,
          )(state.selection);
          if (!enclosing) return false;

          if (!dispatch) return true;

          const afterPos = enclosing.pos + enclosing.node.nodeSize;
          const nextNode = tr.doc.nodeAt(afterPos);
          if (nextNode && nextNode.isTextblock) {
            tr.setSelection(TextSelection.near(tr.doc.resolve(afterPos + 1)));
          } else {
            tr.insert(afterPos, paragraphType.create());
            tr.setSelection(TextSelection.near(tr.doc.resolve(afterPos + 1)));
          }
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },

      deleteCallout:
        () =>
        ({ state, tr, dispatch }) => {
          const calloutType = state.schema.nodes[this.name];
          const paragraphType = state.schema.nodes.paragraph;
          if (!calloutType || !paragraphType) return false;

          const enclosing = findParentNode(
            (node) => node.type === calloutType,
          )(state.selection);
          if (!enclosing) return false;

          if (!dispatch) return true;

          const from = enclosing.pos;
          const to = enclosing.pos + enclosing.node.nodeSize;

          if (tr.doc.childCount === 1) {
            tr.replaceWith(from, to, paragraphType.create());
            tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1)));
          } else {
            tr.delete(from, to);
            const safePos = Math.min(from, tr.doc.content.size);
            tr.setSelection(TextSelection.near(tr.doc.resolve(safePos)));
          }
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => this.editor.commands.exitCallout(),

      Backspace: () => {
        const { state } = this.editor;
        const { selection } = state;
        if (!selection.empty) return false;

        const { $from } = selection;
        if ($from.parentOffset !== 0) return false;

        const enclosing = findParentNode(
          (node) => node.type === this.type,
        )(selection);
        if (!enclosing) return false;

        const paragraphType = state.schema.nodes.paragraph;
        if (
          enclosing.node.childCount === 1 &&
          paragraphType &&
          $from.parent.type === paragraphType &&
          $from.parent.content.size === 0
        ) {
          return this.editor.commands.command(({ tr, dispatch }) => {
            if (!dispatch) return true;
            tr.replaceWith(
              enclosing.pos,
              enclosing.pos + enclosing.node.nodeSize,
              paragraphType.create(),
            );
            tr.setSelection(
              TextSelection.near(tr.doc.resolve(enclosing.pos + 1)),
            );
            tr.scrollIntoView();
            dispatch(tr);
            return true;
          });
        }

        const parentDepth = $from.depth - 1;
        if (
          parentDepth >= enclosing.depth &&
          $from.node(parentDepth).type === this.type &&
          $from.index(parentDepth) > 0
        ) {
          return this.editor.commands.lift(this.name);
        }

        return false;
      },

      ArrowUp: () => {
        const { state } = this.editor;
        const { selection } = state;
        if (!selection.empty) return false;

        const enclosing = findParentNode(
          (node) => node.type === this.type,
        )(selection);
        if (!enclosing || enclosing.pos !== 0) return false;

        const { $from } = selection;
        if ($from.parentOffset !== 0) return false;
        if ($from.before($from.depth) !== enclosing.pos + 1) return false;

        const paragraphType = state.schema.nodes.paragraph;
        if (!paragraphType) return false;

        return this.editor.commands.command(({ tr, dispatch }) => {
          if (!dispatch) return true;
          tr.insert(0, paragraphType.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(1)));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        });
      },

      ArrowDown: () => {
        const { state } = this.editor;
        const { selection } = state;
        if (!selection.empty) return false;

        const enclosing = findParentNode(
          (node) => node.type === this.type,
        )(selection);
        if (!enclosing) return false;

        const afterCallout = enclosing.pos + enclosing.node.nodeSize;
        if (afterCallout < state.doc.content.size) return false;

        const { $from } = selection;
        const atEndOfCurrentTextblock =
          $from.parentOffset === $from.parent.content.size;
        const isLastChildInCallout =
          $from.after($from.depth) === afterCallout - 1;

        if (!atEndOfCurrentTextblock || !isLastChildInCallout) {
          return false;
        }

        return this.editor.commands.exitCallout();
      },
    };
  },
});
