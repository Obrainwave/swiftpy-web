"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { CircleAlert, X } from "lucide-react";
import { parseApiError } from "@/app/api/error";

export const inputClassName =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

export function DocsPageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          Documentation
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function DocsPanel({ children }: { children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
      {children}
    </section>
  );
}

export function DocsError({
  error,
  message,
  fallback = "Something went wrong. Please try again.",
  scrollIntoViewOnChange = false,
}: {
  error?: unknown;
  message?: string;
  fallback?: string;
  scrollIntoViewOnChange?: boolean;
}) {
  const alertRef = useRef<HTMLDivElement>(null);
  const parsed = error !== undefined ? parseApiError(error, message ?? fallback) : null;
  const messages =
    parsed && parsed.messages.length > 0
      ? parsed.messages
      : message
        ? [message]
        : [fallback];
  const signature = messages.join("|");

  useEffect(() => {
    if (scrollIntoViewOnChange && signature && alertRef.current) {
      alertRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [scrollIntoViewOnChange, signature]);

  return (
    <div
      ref={alertRef}
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {messages.length === 1 ? (
        <p className="min-w-0 flex-1">{messages[0]}</p>
      ) : (
        <ul className="min-w-0 flex-1 list-disc space-y-1 pl-4">
          {messages.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DocsFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

export function DocsStatus({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        active
          ? "bg-accent/10 text-accent"
          : "bg-background-alt text-foreground-muted"
      }`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function DocsModal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-modal-title"
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl ${
          wide ? "max-w-6xl" : "max-w-xl"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-5 py-4">
          <h2 id="docs-modal-title" className="text-lg font-bold text-foreground">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </section>
    </div>
  );
}

export function FormActions({
  onCancel,
  pending,
  submitLabel = "Save",
}: {
  onCancel: () => void;
  pending: boolean;
  submitLabel?: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-2 flex justify-end gap-2 border-t border-border bg-surface/95 px-5 py-4 backdrop-blur-xs">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground-muted transition hover:bg-background-alt"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </div>
  );
}

export function getFormValues(event: FormEvent<HTMLFormElement>) {
  return new FormData(event.currentTarget);
}
