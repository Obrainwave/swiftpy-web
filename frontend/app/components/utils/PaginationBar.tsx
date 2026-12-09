"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildPaginationRange } from "@/lib/api/pagination";

interface PaginationBarProps {
  currentPage: number;
  lastPage: number;
  total: number;
  from: number | null;
  to: number | null;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  hideWhenSinglePage?: boolean;
  itemLabel?: string;
  className?: string;
}

/**
 * Accessible pagination bar displaying current result range and page controls.
 */
export function PaginationBar({
  currentPage,
  lastPage,
  total,
  from,
  to,
  onPageChange,
  disabled = false,
  hideWhenSinglePage = false,
  itemLabel = "items",
  className = "",
}: PaginationBarProps) {
  if (total <= 0) return null;
  if (hideWhenSinglePage && lastPage <= 1) return null;

  const tokens = buildPaginationRange(currentPage, lastPage);
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < lastPage;
  const rangeLabel =
    from !== null && to !== null
      ? `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()} ${itemLabel}`
      : `${total.toLocaleString()} ${itemLabel}`;

  return (
    <div
      className={`flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <p className="text-xs text-foreground-muted tabular-nums">{rangeLabel}</p>
      {lastPage > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            disabled={disabled || !hasPrev}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-background-alt disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </button>
          {tokens.map((token, index) =>
            token === "ellipsis" ? (
              <span
                key={`ellipsis-${index}`}
                className="px-2 py-1 text-xs text-foreground-muted select-none"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={token}
                type="button"
                disabled={disabled}
                aria-current={token === currentPage ? "page" : undefined}
                onClick={() => {
                  if (token !== currentPage) onPageChange(token);
                }}
                className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                  token === currentPage
                    ? "bg-primary text-white shadow-xs"
                    : "border border-border bg-surface text-foreground-muted hover:bg-background-alt hover:text-foreground"
                }`}
              >
                {token}
              </button>
            )
          )}
          <button
            type="button"
            disabled={disabled || !hasNext}
            onClick={() => onPageChange(Math.min(lastPage, currentPage + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-background-alt disabled:cursor-not-allowed disabled:opacity-45"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
