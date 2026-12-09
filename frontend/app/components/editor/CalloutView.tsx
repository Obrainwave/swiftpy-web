"use client";

import type { ChangeEvent, KeyboardEvent } from "react";
import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import {
  AlertTriangle,
  CheckCircle2,
  CornerDownLeft,
  Info,
  Lightbulb,
  Trash2,
} from "lucide-react";
import {
  CALLOUT_TYPES,
  CALLOUT_VARIANTS,
  type CalloutType,
  isDefaultCalloutLabel,
  normalizeCalloutLabel,
  normalizeCalloutType,
} from "@/lib/editor/callout";

const CALLOUT_ICONS: Record<CalloutType, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  tip: Lightbulb,
};

export function CalloutView({
  node,
  editor,
  getPos,
  selected,
  updateAttributes,
  deleteNode,
}: ReactNodeViewProps) {
  const type = normalizeCalloutType(node.attrs.type);
  const defaultLabel = CALLOUT_VARIANTS[type].defaultLabel;
  const rawLabel =
    typeof node.attrs.label === "string" ? node.attrs.label : defaultLabel;
  const displayLabel = rawLabel.trim() || defaultLabel;
  const Icon = CALLOUT_ICONS[type];

  const handleTypeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextType = normalizeCalloutType(event.target.value);
    const nextLabel = isDefaultCalloutLabel(rawLabel)
      ? CALLOUT_VARIANTS[nextType].defaultLabel
      : normalizeCalloutLabel(rawLabel, nextType);
    updateAttributes({ type: nextType, label: nextLabel });
  };

  const handleLabelChange = (event: ChangeEvent<HTMLInputElement>) => {
    const sanitized = event.target.value.replace(/[\r\n]+/g, " ");
    updateAttributes({ label: sanitized });
  };

  const handleLabelBlur = () => {
    const normalized = normalizeCalloutLabel(rawLabel, type);
    if (normalized !== rawLabel) {
      updateAttributes({ label: normalized });
    }
  };

  const focusCalloutBody = () => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const { state, view } = editor;
    const currentNode = state.doc.nodeAt(pos);
    if (!currentNode) return;
    const bodyPos = Math.min(pos + 1, state.doc.content.size);
    const tr = state.tr.setSelection(
      TextSelection.near(state.doc.resolve(bodyPos), 1),
    );
    view.dispatch(tr);
    view.focus();
  };

  const handleLabelKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      handleLabelBlur();
      focusCalloutBody();
    }
  };

  const handleExitBelow = () => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const { state } = editor;
    const currentNode = state.doc.nodeAt(pos);
    if (!currentNode) return;

    const afterPos = pos + currentNode.nodeSize;
    const nextNode = state.doc.nodeAt(afterPos);

    if (nextNode && nextNode.isTextblock) {
      editor.chain().focus(afterPos + 1).run();
      return;
    }

    editor
      .chain()
      .insertContentAt(afterPos, { type: "paragraph" })
      .focus(afterPos + 1)
      .run();
  };

  const handleDelete = () => {
    const pos = getPos();
    if (typeof pos !== "number") {
      deleteNode();
      return;
    }

    const { state, view } = editor;
    const currentNode = state.doc.nodeAt(pos);
    const paragraphType = state.schema.nodes.paragraph;
    if (!currentNode) {
      deleteNode();
      return;
    }

    if (state.doc.childCount === 1 && paragraphType) {
      const tr = state.tr.replaceWith(
        pos,
        pos + currentNode.nodeSize,
        paragraphType.create(),
      );
      tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)));
      view.dispatch(tr);
      view.focus();
      return;
    }

    deleteNode();
    view.focus();
  };

  return (
    <NodeViewWrapper
      as="aside"
      role="note"
      aria-label={`${displayLabel} callout`}
      data-callout=""
      data-callout-type={type}
      data-callout-label={displayLabel}
      className={`swiftpy-callout swiftpy-callout-${type}${selected ? " ring-2 ring-primary/40" : ""}`}
    >
      <div
        contentEditable={false}
        data-callout-header=""
        data-callout-controls=""
        className="swiftpy-callout-header flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="inline-flex shrink-0 items-center">
            <Icon className="h-4 w-4 pointer-events-none" aria-hidden="true" />
          </span>
          <input
            type="text"
            value={rawLabel}
            onChange={handleLabelChange}
            onBlur={handleLabelBlur}
            onKeyDown={handleLabelKeyDown}
            placeholder={defaultLabel}
            aria-label="Callout label"
            className="swiftpy-callout-label-input min-w-[6rem] flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-current outline-none transition hover:border-border/70 focus:border-primary/60 focus:bg-surface/80"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <select
            value={type}
            onChange={handleTypeChange}
            aria-label="Callout type"
            className="rounded-md border border-border/80 bg-surface/90 px-2 py-1 text-xs font-medium text-foreground outline-none transition focus:border-primary cursor-pointer"
          >
            {CALLOUT_TYPES.map((variant) => (
              <option key={variant} value={variant}>
                {CALLOUT_VARIANTS[variant].shortName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleExitBelow}
            aria-label="Continue below callout"
            title="Continue writing below (Ctrl/Cmd + Enter)"
            className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-surface/90 px-2 py-1 text-xs font-medium text-foreground-muted transition hover:bg-background-alt hover:text-foreground cursor-pointer"
          >
            <CornerDownLeft
              className="h-3.5 w-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Below</span>
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleDelete}
            aria-label="Delete callout"
            title="Delete callout"
            className="inline-flex items-center justify-center rounded-md border border-border/80 bg-surface/90 p-1 text-foreground-muted transition hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
          >
            <Trash2
              className="h-3.5 w-3.5 pointer-events-none"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <NodeViewContent
        as="div"
        data-callout-body=""
        className="swiftpy-callout-body"
      />
    </NodeViewWrapper>
  );
}
