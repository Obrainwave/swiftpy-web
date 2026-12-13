"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search, Tag, X } from "lucide-react";

export interface TagOption {
  id: number;
  name: string;
  slug: string;
}

export interface TagInputProps {
  label?: string;
  value: TagOption[];
  onChange: (tags: TagOption[]) => void;
  suggestions: TagOption[];
  query: string;
  onQueryChange: (query: string) => void;
  onCreateTag?: (name: string) => Promise<TagOption | null | undefined>;
  isLoading?: boolean;
  isCreating?: boolean;
  searchError?: string | null;
  maxTags?: number;
  allowCreate?: boolean;
  placeholder?: string;
  id?: string;
  name?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  containerClassName?: string;
}

export function TagInput({
  label,
  value,
  onChange,
  suggestions,
  query,
  onQueryChange,
  onCreateTag,
  isLoading = false,
  isCreating = false,
  searchError = null,
  maxTags = 5,
  allowCreate = true,
  placeholder = "Search and select tags...",
  id,
  name,
  error,
  helperText,
  required = false,
  disabled = false,
  containerClassName = "",
}: TagInputProps) {
  const generatedId = useId();
  const inputId =
    id || (label ? label.toLowerCase().replace(/\s+/g, "-") : generatedId);
  const listboxId = `${inputId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const atLimit = value.length >= maxTags;
  const trimmedQuery = query.trim();

  const selectedIds = useMemo(() => new Set(value.map((tag) => tag.id)), [value]);

  const availableSuggestions = useMemo(
    () => suggestions.filter((tag) => !selectedIds.has(tag.id)),
    [suggestions, selectedIds],
  );

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const lower = trimmedQuery.toLowerCase();
    return (
      value.some((tag) => tag.name.toLowerCase() === lower) ||
      suggestions.some((tag) => tag.name.toLowerCase() === lower)
    );
  }, [trimmedQuery, value, suggestions]);

  const canCreate =
    allowCreate &&
    Boolean(onCreateTag) &&
    Boolean(trimmedQuery) &&
    !hasExactMatch &&
    !atLimit &&
    !disabled;

  const totalActions = availableSuggestions.length + (canCreate ? 1 : 0);
  const resolvedActiveIndex = activeIndex < totalActions ? activeIndex : -1;

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const addTag = (tag: TagOption) => {
    if (disabled || value.length >= maxTags || selectedIds.has(tag.id)) return;
    onChange([...value, tag]);
    onQueryChange("");
    setActiveIndex(-1);
    if (value.length + 1 >= maxTags) {
      setIsOpen(false);
    }
    inputRef.current?.focus();
  };

  const removeTag = (tagId: number) => {
    if (disabled) return;
    onChange(value.filter((tag) => tag.id !== tagId));
    inputRef.current?.focus();
  };

  const handleCreate = async () => {
    if (!canCreate || !onCreateTag || isCreating) return;
    const created = await onCreateTag(trimmedQuery);
    if (created) {
      addTag(created);
    }
  };

  const handleKeyDown = async (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      if (totalActions > 0) {
        setActiveIndex((prev) => {
          const current = prev < totalActions ? prev : -1;
          return (current + 1) % totalActions;
        });
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) setIsOpen(true);
      if (totalActions > 0) {
        setActiveIndex((prev) => {
          const current = prev < totalActions ? prev : -1;
          return current <= 0 ? totalActions - 1 : current - 1;
        });
      }
      return;
    }

    if (event.key === "Escape") {
      setIsOpen(false);
      return;
    }

    if (event.key === "Backspace" && !query && value.length > 0) {
      event.preventDefault();
      removeTag(value[value.length - 1].id);
      return;
    }

    if (event.key === "Enter") {
      if (!isOpen && !trimmedQuery) return;
      event.preventDefault();
      if (
        resolvedActiveIndex >= 0 &&
        resolvedActiveIndex < availableSuggestions.length
      ) {
        addTag(availableSuggestions[resolvedActiveIndex]);
        return;
      }
      if (
        canCreate &&
        (resolvedActiveIndex === availableSuggestions.length ||
          (resolvedActiveIndex === -1 && availableSuggestions.length === 0))
      ) {
        await handleCreate();
        return;
      }
      if (availableSuggestions.length === 1 && !atLimit) {
        addTag(availableSuggestions[0]);
      }
    }
  };

  const limitHelper = atLimit
    ? `Maximum of ${maxTags} tags selected.`
    : helperText;

  return (
    <div ref={containerRef} className={`w-full space-y-1.5 ${containerClassName}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-foreground dark:text-foreground/90 tracking-wide select-none"
          >
            {label}
            {required && <span className="ml-0.5 text-primary">*</span>}
          </label>
          <span
            data-tag-count=""
            className={`text-[11px] font-medium ${atLimit ? "text-secondary" : "text-foreground-muted"
              }`}
          >
            {value.length}/{maxTags} tags
          </span>
        </div>
      )}

      {name &&
        value.map((tag) => (
          <input key={tag.id} type="hidden" name={name} value={String(tag.id)} />
        ))}

      <div className="relative">
        <div
          onClick={() => {
            if (!disabled) {
              setIsOpen(true);
              inputRef.current?.focus();
            }
          }}
          className={`flex min-h-[42px] w-full flex-wrap items-center gap-1.5 rounded-md border bg-surface px-3 py-2 text-sm text-foreground transition-all duration-150 ${disabled
            ? "cursor-not-allowed bg-background-alt opacity-60"
            : "cursor-text"
            } ${error
              ? "border-primary focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
              : "border-border hover:border-foreground/30 focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/20"
            }`}
        >
          <Search
            className="h-4 w-4 shrink-0 text-foreground-muted"
            aria-hidden="true"
          />

          {value.map((tag) => (
            <span
              key={tag.id}
              data-selected-tag={tag.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-secondary/25 bg-secondary/10 px-2.5 py-0.5 text-xs font-semibold text-secondary"
            >
              <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{tag.name}</span>
              <button
                type="button"
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  removeTag(tag.id);
                }}
                aria-label={`Remove ${tag.name}`}
                className="rounded-full p-0.5 text-secondary/80 transition-colors hover:bg-secondary/15 hover:text-primary cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={isOpen && !atLimit}
            aria-controls={listboxId}
            aria-autocomplete="list"
            disabled={disabled || atLimit}
            value={query}
            onFocus={() => {
              if (!atLimit && !disabled) setIsOpen(true);
            }}
            onChange={(event) => {
              onQueryChange(event.target.value);
              setActiveIndex(-1);
              if (!isOpen && !atLimit) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              atLimit
                ? `Limit of ${maxTags} tags reached`
                : value.length === 0
                  ? placeholder
                  : "Add another tag..."
            }
            className="min-w-[140px] flex-1 bg-transparent py-0.5 text-sm text-foreground placeholder:text-foreground-muted/70 outline-hidden disabled:cursor-not-allowed"
          />

          {(isLoading || isCreating) && (
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-secondary"
              aria-hidden="true"
            />
          )}
        </div>

        {isOpen && !disabled && !atLimit && (
          <div
            id={listboxId}
            role="listbox"
            className="absolute z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-surface py-1.5 shadow-xl"
          >
            {searchError ? (
              <p className="px-3.5 py-2 text-xs font-medium text-primary">
                {searchError}
              </p>
            ) : isLoading ? (
              <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs text-foreground-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-secondary" />
                <span>Searching tags...</span>
              </div>
            ) : availableSuggestions.length > 0 ? (
              availableSuggestions.map((tag, idx) => {
                const isActive = idx === resolvedActiveIndex;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addTag(tag)}
                    className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition-colors cursor-pointer ${isActive
                      ? "bg-secondary/10 text-secondary"
                      : "text-foreground hover:bg-background-alt"
                      }`}
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Tag className="h-3.5 w-3.5 text-secondary" />
                      <span>{tag.name}</span>
                    </span>
                    <span className="font-mono text-xs text-foreground-muted">
                      /{tag.slug}
                    </span>
                  </button>
                );
              })
            ) : !canCreate ? (
              <p className="px-3.5 py-2 text-xs text-foreground-muted">
                {trimmedQuery
                  ? "No matching tags found."
                  : "Type to filter available blog tags."}
              </p>
            ) : null}

            {canCreate && (
              <button
                type="button"
                disabled={isCreating}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void handleCreate()}
                className={`mt-0.5 flex w-full items-center gap-2 border-t border-border px-3.5 py-2 text-left text-xs font-semibold text-secondary transition-colors hover:bg-secondary/10 cursor-pointer ${resolvedActiveIndex === availableSuggestions.length ? "bg-secondary/10" : ""
                  }`}
              >
                {isCreating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Create &amp; add &ldquo;{trimmedQuery}&rdquo;</span>
              </button>
            )}
          </div>
        )}
      </div>

      {error ? (
        <p className="text-xs font-medium text-primary">{error}</p>
      ) : limitHelper ? (
        <p className="text-xs text-foreground-muted">{limitHelper}</p>
      ) : null}
    </div>
  );
}
