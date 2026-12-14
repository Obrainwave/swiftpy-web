"use client";

import { useState, type ReactNode } from "react";
import { Code2, Eye, EyeOff, Pencil } from "lucide-react";
import { PublishedCodeBlock } from "@/app/components/editor/PublishedCodeBlock";
import { PublishedRichContent } from "@/app/components/editor/PublishedRichContent";
import { DocsFieldError, inputClassName } from "./DocsUi";

interface DocsRichContentFieldProps {
  label: string;
  labelId?: string;
  value: string;
  keyPrefix: string;
  emptyMessage?: string;
  error?: string;
  children: ReactNode;
}

/**
 * Wraps a rich-text or Markdown editor with Write / Docs preview tabs so
 * admins see exact Docs page code block and content styling before saving.
 */
export function DocsRichContentField({
  label,
  labelId,
  value,
  keyPrefix,
  emptyMessage = "Nothing to preview yet.",
  error,
  children,
}: DocsRichContentFieldProps) {
  const [mode, setMode] = useState<"write" | "preview">("write");

  return (
    <div className="space-y-1.5" role="group" aria-labelledby={labelId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-foreground">
          {label}
        </span>
        <div
          className="inline-flex rounded-lg border border-border bg-background-alt p-0.5 text-xs"
          role="tablist"
          aria-label={`${label} view mode`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "write"}
            onClick={() => setMode("write")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              mode === "write"
                ? "bg-surface text-foreground shadow-xs"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <Pencil className="h-3 w-3" />
            Write
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "preview"}
            onClick={() => setMode("preview")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              mode === "preview"
                ? "bg-surface text-foreground shadow-xs"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <Eye className="h-3 w-3" />
            Docs preview
          </button>
        </div>
      </div>

      <div className={mode === "preview" ? "hidden" : undefined}>{children}</div>

      {mode === "preview" && (
        <div className="rounded-xl border border-border bg-background/50 p-4">
          {value.trim() ? (
            <PublishedRichContent markdown={value} keyPrefix={keyPrefix} />
          ) : (
            <p className="text-sm text-foreground-muted">{emptyMessage}</p>
          )}
        </div>
      )}

      <DocsFieldError message={error} />
    </div>
  );
}

interface DocsMarkdownFieldProps {
  name: string;
  label: string;
  initialValue: string;
  keyPrefix: string;
  rows?: number;
  placeholder?: string;
  error?: string;
}

/**
 * Controlled Markdown textarea paired with live Docs preview while preserving
 * native FormData submission under `name`.
 */
export function DocsMarkdownField({
  name,
  label,
  initialValue,
  keyPrefix,
  rows = 5,
  placeholder,
  error,
}: DocsMarkdownFieldProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <DocsRichContentField
      label={`${label} (Markdown)`}
      labelId={`${name}-field-label`}
      value={value}
      keyPrefix={keyPrefix}
      error={error}
    >
      <textarea
        aria-labelledby={`${name}-field-label`}
        name={name}
        rows={rows}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className={`${inputClassName} font-mono`}
        placeholder={placeholder}
      />
    </DocsRichContentField>
  );
}

interface DocsCodeBlockPreviewFieldProps {
  label: ReactNode;
  htmlFor?: string;
  code: string;
  language?: string;
  previewLabel?: string;
  emptyMessage?: string;
  error?: string;
  children: ReactNode;
}

/**
 * Wraps a raw code control (keeping it mounted and focusable for validation)
 * with a collapsible live PublishedCodeBlock preview matching the Docs page.
 */
export function DocsCodeBlockPreviewField({
  label,
  htmlFor,
  code,
  language = "python",
  previewLabel = "Python",
  emptyMessage = "Enter code above to preview how it renders on the Docs page.",
  error,
  children,
}: DocsCodeBlockPreviewFieldProps) {
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
            {label}
          </label>
        ) : (
          <span className="text-sm font-medium text-foreground">{label}</span>
        )}
        <button
          type="button"
          aria-expanded={showPreview}
          onClick={() => setShowPreview((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background-alt px-2.5 py-1 text-xs font-medium text-foreground-muted transition hover:border-primary/40 hover:text-foreground"
        >
          {showPreview ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              Hide Docs preview
            </>
          ) : (
            <>
              <Code2 className="h-3.5 w-3.5" />
              Docs preview
            </>
          )}
        </button>
      </div>

      {children}
      <DocsFieldError message={error} />

      {showPreview && (
        <div className="space-y-1.5 rounded-xl border border-border bg-background/50 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
            Docs code block preview
          </p>
          {code.trim() ? (
            <PublishedCodeBlock
              snippet={{
                language,
                label: previewLabel,
                code,
              }}
              className="!my-0"
            />
          ) : (
            <p className="text-sm text-foreground-muted">{emptyMessage}</p>
          )}
        </div>
      )}
    </div>
  );
}

interface DocsControlledCodeInputFieldProps {
  name: string;
  label: string;
  initialValue: string;
  previewLabel?: string;
  placeholder?: string;
  error?: string;
}

/**
 * Controlled single-line code input paired with a collapsible PublishedCodeBlock
 * preview while keeping FormData `name` intact.
 */
export function DocsControlledCodeInputField({
  name,
  label,
  initialValue,
  previewLabel = "Python",
  placeholder,
  error,
}: DocsControlledCodeInputFieldProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <DocsCodeBlockPreviewField
      label={label}
      htmlFor={`${name}-code-input`}
      code={value}
      previewLabel={previewLabel}
      error={error}
    >
      <input
        id={`${name}-code-input`}
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className={`${inputClassName} font-mono`}
        placeholder={placeholder}
      />
    </DocsCodeBlockPreviewField>
  );
}
