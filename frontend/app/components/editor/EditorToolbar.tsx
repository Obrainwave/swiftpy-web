"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  CheckCircle2,
  ChevronDown,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Info,
  Italic,
  Lightbulb,
  Link as LinkIcon,
  List,
  ListOrdered,
  MessageSquarePlus,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Table,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import {
  CALLOUT_TYPES,
  CALLOUT_VARIANTS,
  type CalloutType,
  normalizeCalloutType,
} from "@/lib/editor/callout";

interface EditorToolbarProps {
  editor: Editor;
  onInsertLink: () => void;
  onInsertImage: () => void;
}

const CALLOUT_MENU_ICONS: Record<CalloutType, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  tip: Lightbulb,
};

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`rounded-md p-2 transition ${
        active
          ? "bg-primary/12 text-primary"
          : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function EditorToolbar({ editor, onInsertLink, onInsertImage }: EditorToolbarProps) {
  const [calloutMenuOpen, setCalloutMenuOpen] = useState(false);
  const calloutMenuContainerRef = useRef<HTMLDivElement>(null);
  const calloutTriggerRef = useRef<HTMLButtonElement>(null);

  const inCallout = editor.isActive("callout");
  const activeCalloutType = inCallout
    ? normalizeCalloutType(editor.getAttributes("callout").type)
    : null;

  useEffect(() => {
    if (!calloutMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as globalThis.Node | null;
      if (
        calloutMenuContainerRef.current &&
        target &&
        !calloutMenuContainerRef.current.contains(target)
      ) {
        setCalloutMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setCalloutMenuOpen(false);
        calloutTriggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [calloutMenuOpen]);

  const handleSelectCalloutVariant = (variant: CalloutType) => {
    if (inCallout) {
      editor.chain().focus().setCalloutType(variant).run();
    } else {
      editor.chain().focus().insertCallout({ type: variant }).run();
    }
    setCalloutMenuOpen(false);
  };

  return (
    <div className="sticky top-0 z-10 shrink-0 flex flex-wrap items-center gap-0.5 rounded-t-xl border-b border-border bg-surface p-2">
      <ToolButton label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-border" />
      <ToolButton label="Heading 1" active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        <Heading1 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        <Heading2 className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        <Heading3 className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-border" />
      <ToolButton label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Underline" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <Underline className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Inline code" active={editor.isActive("code")} onClick={() => editor.chain().focus().toggleCode().run()}>
        <Code className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-border" />
      <ToolButton label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Blockquote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Horizontal rule" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-border" />
      <ToolButton label="Align left" active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
        <AlignLeft className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Align center" active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
        <AlignCenter className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Align right" active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
        <AlignRight className="h-4 w-4" />
      </ToolButton>
      <span className="mx-1 h-5 w-px bg-border" />
      <ToolButton label="Insert link" active={editor.isActive("link")} onClick={onInsertLink}>
        <LinkIcon className="h-4 w-4" />
      </ToolButton>
      <ToolButton label="Upload image" onClick={onInsertImage}>
        <ImageIcon className="h-4 w-4" />
      </ToolButton>
      <ToolButton
        label="Insert code block"
        active={editor.isActive("codeBlock")}
        onClick={() => editor.chain().focus().toggleCodeBlock({ language: "plaintext" }).run()}
      >
        <SquareCode className="h-4 w-4" />
      </ToolButton>
      <div ref={calloutMenuContainerRef} className="relative">
        <button
          ref={calloutTriggerRef}
          type="button"
          aria-label="Callout"
          title="Callout"
          aria-haspopup="menu"
          aria-expanded={calloutMenuOpen}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setCalloutMenuOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-md p-2 transition ${
            inCallout || calloutMenuOpen
              ? "bg-primary/12 text-primary"
              : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
          }`}
        >
          <MessageSquarePlus className="h-4 w-4" />
          <ChevronDown className="h-3 w-3 opacity-80" />
        </button>

        {calloutMenuOpen && (
          <div
            role="menu"
            aria-label="Callout options"
            className="absolute left-0 top-full z-30 mt-1.5 w-52 rounded-xl border border-border bg-surface p-1.5 shadow-lg"
          >
            <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-foreground-muted">
              {inCallout ? "Callout variant" : "Insert callout"}
            </p>
            {CALLOUT_TYPES.map((variant) => {
              const Icon = CALLOUT_MENU_ICONS[variant];
              const isSelected = activeCalloutType === variant;
              return (
                <button
                  key={variant}
                  type="button"
                  role="menuitem"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleSelectCalloutVariant(variant)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                    isSelected
                      ? "bg-primary/10 text-primary"
                      : "text-foreground hover:bg-background-alt"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{CALLOUT_VARIANTS[variant].defaultLabel}</span>
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}

            {inCallout && (
              <div className="mt-1 border-t border-border pt-1">
                <button
                  type="button"
                  role="menuitem"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().insertCallout({ type: "info" }).run();
                    setCalloutMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition hover:bg-background-alt"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Insert callout below</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().deleteCallout().run();
                    setCalloutMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Delete callout</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <ToolButton label="Insert table" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
        <Table className="h-4 w-4" />
      </ToolButton>
      {editor.isActive("table") && (
        <>
          <ToolButton label="Add column before" onClick={() => editor.chain().focus().addColumnBefore().run()}>
            <span className="px-0.5 text-xs font-medium">CB</span>
          </ToolButton>
          <ToolButton label="Add column after" onClick={() => editor.chain().focus().addColumnAfter().run()}>
            <span className="px-0.5 text-xs font-medium">CA</span>
          </ToolButton>
          <ToolButton label="Delete column" onClick={() => editor.chain().focus().deleteColumn().run()}>
            <span className="px-0.5 text-xs font-medium">DC</span>
          </ToolButton>
          <ToolButton label="Add row before" onClick={() => editor.chain().focus().addRowBefore().run()}>
            <span className="px-0.5 text-xs font-medium">RB</span>
          </ToolButton>
          <ToolButton label="Add row after" onClick={() => editor.chain().focus().addRowAfter().run()}>
            <span className="px-0.5 text-xs font-medium">RA</span>
          </ToolButton>
          <ToolButton label="Delete row" onClick={() => editor.chain().focus().deleteRow().run()}>
            <span className="px-0.5 text-xs font-medium">DR</span>
          </ToolButton>
          <ToolButton label="Delete table" onClick={() => editor.chain().focus().deleteTable().run()}>
            <span className="px-0.5 text-xs font-medium">DT</span>
          </ToolButton>
        </>
      )}
    </div>
  );
}
