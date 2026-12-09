"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { filterSearchableOptions, type SelectOptionDepth } from "@/lib/form/grouped-select";

export interface BaseSelectEmptyOption {
  value: string;
  label: string;
  description?: string;
}

export interface BaseSelectItem {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  depth?: SelectOptionDepth;
  parentPathLabel?: string;
  pathLabels?: string[];
  hasChildren?: boolean;
  selectable?: boolean;
  disabled?: boolean;
  isEmptyOption?: boolean;
}

export interface BaseSearchableSelectProps {
  items: readonly BaseSelectItem[];
  allItems?: readonly BaseSelectItem[];
  emptyOption?: BaseSelectEmptyOption;
  selectedItem?: BaseSelectItem;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  showHierarchyPathInTrigger?: boolean;
  label?: string;
  name?: string;
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  clearable?: boolean;
  clearValue?: string;
  clearLabel?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  className?: string;
  triggerClassName?: string;
  popoverClassName?: string;
}

interface PopoverCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
}

function assignRef<T>(ref: Ref<T> | undefined, instance: T | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(instance);
  } else {
    (ref as MutableRefObject<T | null>).current = instance;
  }
}

function isSelectableEnabled(item: BaseSelectItem | undefined): boolean {
  return Boolean(item && !item.disabled && item.selectable !== false);
}

function findNextInteractiveIndex(
  items: readonly BaseSelectItem[],
  startIndex: number,
  direction: 1 | -1
): number {
  if (items.length === 0) return -1;
  for (let step = 1; step <= items.length; step += 1) {
    const candidateIndex =
      (startIndex + direction * step + items.length * 2) % items.length;
    if (isSelectableEnabled(items[candidateIndex])) {
      return candidateIndex;
    }
  }
  return -1;
}

function findEdgeInteractiveIndex(
  items: readonly BaseSelectItem[],
  fromEnd: boolean
): number {
  if (items.length === 0) return -1;
  if (!fromEnd) {
    return items.findIndex((item) => isSelectableEnabled(item));
  }
  for (let index = items.length - 1; index >= 0; index -= 1) {
    if (isSelectableEnabled(items[index])) return index;
  }
  return -1;
}

const DEFAULT_TRIGGER_STYLING =
  "rounded-md bg-surface text-foreground border border-border hover:border-foreground/30 focus:border-secondary focus:ring-2 focus:ring-secondary/20 px-3.5 py-2.5 text-sm";

function DepthIndicators({ depth }: { depth: SelectOptionDepth }) {
  if (depth === 0) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none shrink-0">
      <span className="absolute top-0 bottom-0 left-3.5 w-px bg-border/80" />
      {depth === 2 ? (
        <span className="absolute top-0 bottom-0 left-7.5 w-px bg-border/80" />
      ) : null}
    </span>
  );
}

function getRowIndentationClass(depth: SelectOptionDepth): string {
  if (depth === 1) return "pl-7 pr-2.5";
  if (depth === 2) return "pl-11 pr-2.5";
  return "px-2.5";
}

/**
 * Shared accessible searchable combobox primitive used by SearchableSelect and SearchableGroupedSelect.
 */
export const BaseSearchableSelect = forwardRef<HTMLButtonElement, BaseSearchableSelectProps>(
  function BaseSearchableSelect(
    {
      items,
      allItems,
      emptyOption,
      selectedItem: selectedItemProp,
      value,
      defaultValue = "",
      onChange,
      searchQuery,
      onSearchQueryChange,
      showHierarchyPathInTrigger = false,
      label,
      name,
      id,
      ariaLabel,
      placeholder = "Select an option...",
      searchPlaceholder = "Search options...",
      emptyMessage = "No matching options found.",
      clearable = false,
      clearValue = "",
      clearLabel = "Clear selection",
      required = false,
      disabled = false,
      error,
      helperText,
      className = "",
      triggerClassName,
      popoverClassName = "",
    },
    forwardedRef
  ) {
    const generatedId = useId();
    const triggerId = id ?? `${generatedId}-trigger`;
    const labelId = `${generatedId}-label`;
    const listboxId = `${generatedId}-listbox`;
    const searchInputId = `${generatedId}-search`;
    const errorId = `${generatedId}-error`;
    const helperId = `${generatedId}-helper`;

    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = useState(defaultValue);
    const currentValue = isControlled ? value : internalValue;

    const emptyBaseItem = useMemo<BaseSelectItem | undefined>(
      () =>
        emptyOption
          ? {
              value: emptyOption.value,
              label: emptyOption.label,
              description: emptyOption.description,
              depth: 0,
              selectable: true,
              isEmptyOption: true,
            }
          : undefined,
      [emptyOption]
    );

    const visibleItems = useMemo(() => {
      if (!emptyBaseItem) return items;
      const matchesEmpty =
        filterSearchableOptions([emptyBaseItem], searchQuery).length > 0;
      return matchesEmpty ? [emptyBaseItem, ...items] : items;
    }, [emptyBaseItem, items, searchQuery]);

    const resolvedAllItems = useMemo(
      () => (emptyBaseItem ? [emptyBaseItem, ...(allItems ?? items)] : allItems ?? items),
      [allItems, emptyBaseItem, items]
    );

    const selectedItem = useMemo(
      () =>
        selectedItemProp ??
        resolvedAllItems.find(
          (item) => item.value === currentValue && item.selectable !== false
        ),
      [currentValue, resolvedAllItems, selectedItemProp]
    );

    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [coords, setCoords] = useState<PopoverCoords | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const setMergedTriggerRef = useCallback(
      (node: HTMLButtonElement | null) => {
        triggerRef.current = node;
        assignRef(forwardedRef, node);
      },
      [forwardedRef]
    );

    const updatePosition = useCallback(() => {
      if (typeof window === "undefined" || !triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const width = Math.max(rect.width, 220);
      const viewportWidth = window.innerWidth || 1024;
      const viewportHeight = window.innerHeight || 768;
      const clampedLeft = Math.max(
        8,
        Math.min(rect.left, Math.max(8, viewportWidth - width - 8))
      );
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;
      const placeAbove = spaceBelow < 240 && spaceAbove > spaceBelow;

      setCoords(
        placeAbove
          ? {
              bottom: Math.max(8, viewportHeight - rect.top + 6),
              left: clampedLeft,
              width,
            }
          : {
              top: rect.bottom + 6,
              left: clampedLeft,
              width,
            }
      );
    }, []);

    const closeMenu = useCallback(
      (options?: { restoreFocus?: boolean }) => {
        setIsOpen(false);
        setActiveIndex(-1);
        onSearchQueryChange("");
        if (options?.restoreFocus) {
          triggerRef.current?.focus();
        }
      },
      [onSearchQueryChange]
    );

    const defaultHighlightedIndex = useMemo(() => {
      const selectedIdx = visibleItems.findIndex(
        (item) => item.value === currentValue && isSelectableEnabled(item)
      );
      if (selectedIdx >= 0) return selectedIdx;
      return findEdgeInteractiveIndex(visibleItems, false);
    }, [currentValue, visibleItems]);

    const resolvedActiveIndex = useMemo(() => {
      if (!isOpen) return -1;
      if (activeIndex >= 0 && isSelectableEnabled(visibleItems[activeIndex])) {
        return activeIndex;
      }
      return defaultHighlightedIndex;
    }, [activeIndex, defaultHighlightedIndex, isOpen, visibleItems]);

    const openMenu = useCallback(() => {
      if (disabled) return;
      updatePosition();
      setActiveIndex(defaultHighlightedIndex);
      setIsOpen(true);
    }, [defaultHighlightedIndex, disabled, updatePosition]);

    const commitValue = useCallback(
      (nextValue: string) => {
        if (!isControlled) {
          setInternalValue(nextValue);
        }
        onChange?.(nextValue);
        closeMenu({ restoreFocus: true });
      },
      [closeMenu, isControlled, onChange]
    );

    const handleSearchInputChange = useCallback(
      (nextQuery: string) => {
        setActiveIndex(-1);
        onSearchQueryChange(nextQuery);
      },
      [onSearchQueryChange]
    );

    useEffect(() => {
      if (!isOpen) return;
      searchInputRef.current?.focus();

      const handleOutsideMouseDown = (event: MouseEvent) => {
        const target = event.target as (EventTarget & { nodeType?: number }) | null;
        if (!target || typeof target.nodeType !== "number") return;
        const targetNode = target as unknown as Node;
        if (
          containerRef.current?.contains(targetNode) ||
          popoverRef.current?.contains(targetNode)
        ) {
          return;
        }
        closeMenu();
      };

      // Capture-phase Escape closes only this dropdown before drawer/modal document listeners run.
      const handleDocumentKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        closeMenu({ restoreFocus: true });
      };

      const handleViewportChange = (event: Event) => {
        const target = event.target as (EventTarget & { nodeType?: number }) | null;
        if (
          target &&
          typeof target.nodeType === "number" &&
          popoverRef.current?.contains(target as unknown as Node)
        ) {
          return;
        }
        updatePosition();
      };

      document.addEventListener("mousedown", handleOutsideMouseDown);
      document.addEventListener("keydown", handleDocumentKeyDown, true);
      window.addEventListener("resize", handleViewportChange);
      window.addEventListener("scroll", handleViewportChange, true);

      return () => {
        document.removeEventListener("mousedown", handleOutsideMouseDown);
        document.removeEventListener("keydown", handleDocumentKeyDown, true);
        window.removeEventListener("resize", handleViewportChange);
        window.removeEventListener("scroll", handleViewportChange, true);
      };
    }, [closeMenu, isOpen, updatePosition]);

    useEffect(() => {
      if (!isOpen || resolvedActiveIndex < 0) return;
      const optionEl = optionRefs.current[resolvedActiveIndex];
      if (optionEl && typeof optionEl.scrollIntoView === "function") {
        optionEl.scrollIntoView({ block: "nearest" });
      }
    }, [resolvedActiveIndex, isOpen]);

    const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        openMenu();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (isOpen) {
          closeMenu({ restoreFocus: true });
        } else {
          openMenu();
        }
      }
    };

    const handlePopoverKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => {
          const base = prev >= 0 ? prev : resolvedActiveIndex;
          return base < 0
            ? findEdgeInteractiveIndex(visibleItems, false)
            : findNextInteractiveIndex(visibleItems, base, 1);
        });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => {
          const base = prev >= 0 ? prev : resolvedActiveIndex;
          return base < 0
            ? findEdgeInteractiveIndex(visibleItems, true)
            : findNextInteractiveIndex(visibleItems, base, -1);
        });
      } else if (event.key === "Home") {
        event.preventDefault();
        setActiveIndex(findEdgeInteractiveIndex(visibleItems, false));
      } else if (event.key === "End") {
        event.preventDefault();
        setActiveIndex(findEdgeInteractiveIndex(visibleItems, true));
      } else if (event.key === "Enter") {
        const current =
          resolvedActiveIndex >= 0 ? visibleItems[resolvedActiveIndex] : undefined;
        if (isSelectableEnabled(current) && current) {
          event.preventDefault();
          commitValue(current.value);
        }
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu({ restoreFocus: true });
      } else if (event.key === "Tab") {
        closeMenu();
      }
    };

    const displayLabel = useMemo(() => {
      if (!selectedItem) return placeholder;
      if (
        showHierarchyPathInTrigger &&
        selectedItem.pathLabels &&
        selectedItem.pathLabels.length > 1
      ) {
        return selectedItem.pathLabels.join(" / ");
      }
      return selectedItem.label;
    }, [placeholder, selectedItem, showHierarchyPathInTrigger]);

    const displayTitle =
      selectedItem?.pathLabels && selectedItem.pathLabels.length > 1
        ? selectedItem.pathLabels.join(" / ")
        : selectedItem?.label;

    const showInlineClear =
      clearable &&
      !disabled &&
      Boolean(currentValue) &&
      currentValue !== clearValue &&
      !selectedItem?.isEmptyOption;

    const describedBy = [error ? errorId : null, !error && helperText ? helperId : null]
      .filter(Boolean)
      .join(" ");

    const activeOptionId =
      isOpen &&
      resolvedActiveIndex >= 0 &&
      isSelectableEnabled(visibleItems[resolvedActiveIndex])
        ? `${listboxId}-option-${resolvedActiveIndex}`
        : undefined;

    const isSearching = searchQuery.trim().length > 0;
    const isPortalReady = typeof document !== "undefined";

    const popoverContent =
      isOpen && isPortalReady ? (
        <div
          ref={popoverRef}
          style={{
            position: "fixed",
            top: coords?.top,
            bottom: coords?.bottom,
            left: coords?.left ?? 0,
            width: coords?.width,
            maxWidth: "calc(100vw - 16px)",
          }}
          className={`z-[70] overflow-hidden rounded-xl border border-border bg-surface shadow-xl ${popoverClassName}`}
          onKeyDown={handlePopoverKeyDown}
        >
          <div className="border-b border-border bg-background/60 p-2">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-foreground-muted"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id={searchInputId}
                type="text"
                role="searchbox"
                aria-label={searchPlaceholder}
                aria-controls={listboxId}
                aria-activedescendant={activeOptionId}
                value={searchQuery}
                onChange={(event) => handleSearchInputChange(event.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-md border border-border bg-surface py-1.5 pr-7 pl-8 text-xs text-foreground placeholder:text-foreground-muted/70 outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    handleSearchInputChange("");
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-1.5 rounded p-0.5 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            aria-label={!label ? ariaLabel ?? placeholder : undefined}
            className="max-h-64 overflow-y-auto p-1.5"
          >
            {visibleItems.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-foreground-muted">
                {emptyMessage}
              </div>
            ) : (
              visibleItems.map((item, index) => {
                const depth = item.depth ?? 0;
                const isSelected = Boolean(selectedItem && item.value === selectedItem.value);
                const isInteractive = isSelectableEnabled(item);
                const isActive = isInteractive && resolvedActiveIndex === index;
                const indentClass = getRowIndentationClass(depth);

                if (item.selectable === false) {
                  return (
                    <div
                      key={`${item.value}-${index}`}
                      role="presentation"
                      data-depth={depth}
                      className={`relative mt-1 first:mt-0 flex items-center justify-between gap-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground-muted select-none ${indentClass}`}
                    >
                      <DepthIndicators depth={depth} />
                      <span className="truncate">{item.label}</span>
                      {item.badge ? (
                        <span className="shrink-0 rounded bg-background-alt px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-foreground-muted">
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                  );
                }

                return (
                  <button
                    key={`${item.value}-${index}`}
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    id={`${listboxId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={item.disabled || undefined}
                    disabled={item.disabled}
                    data-depth={depth}
                    data-value={item.value}
                    onMouseEnter={() => {
                      if (isInteractive) setActiveIndex(index);
                    }}
                    onClick={() => {
                      if (!isInteractive) return;
                      commitValue(item.value);
                    }}
                    className={`relative flex w-full items-center justify-between gap-2 rounded-lg py-1.5 text-left text-sm transition-colors ${indentClass} ${
                      item.disabled
                        ? "cursor-not-allowed opacity-50"
                        : isSelected
                          ? "bg-primary/10 font-medium text-primary"
                          : isActive
                            ? "bg-background-alt text-foreground"
                            : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
                    }`}
                  >
                    <DepthIndicators depth={depth} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {depth > 0 ? (
                          <span
                            aria-hidden="true"
                            className={`inline-block shrink-0 rounded-full ${
                              depth === 1
                                ? "h-1.5 w-1.5 bg-foreground-muted/50"
                                : "h-1 w-1 bg-foreground-muted/40"
                            }`}
                          />
                        ) : null}
                        <span
                          className={`truncate ${
                            depth === 0 && item.hasChildren ? "font-semibold text-foreground" : ""
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.badge ? (
                          <span className="shrink-0 rounded bg-background-alt px-1.5 py-0.5 text-[10px] font-medium text-foreground-muted">
                            {item.badge}
                          </span>
                        ) : null}
                      </div>

                      {isSearching && item.parentPathLabel ? (
                        <p className="mt-0.5 truncate text-[11px] text-foreground-muted">
                          {item.parentPathLabel}
                        </p>
                      ) : item.description ? (
                        <p className="mt-0.5 truncate text-[11px] text-foreground-muted">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    {isSelected ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null;

    return (
      <div ref={containerRef} className={`flex flex-col gap-1.5 ${className}`}>
        {label ? (
          <label
            id={labelId}
            htmlFor={triggerId}
            className="text-xs font-semibold tracking-wide text-foreground dark:text-foreground/90"
          >
            {label}
          </label>
        ) : null}

        {name ? (
          <input type="hidden" name={name} value={currentValue} disabled={disabled} readOnly />
        ) : null}

        <div className="relative">
          <button
            ref={setMergedTriggerRef}
            id={triggerId}
            type="button"
            role="combobox"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listboxId : undefined}
            aria-required={required || undefined}
            aria-invalid={Boolean(error) || undefined}
            aria-label={!label ? ariaLabel : undefined}
            aria-labelledby={label ? labelId : undefined}
            aria-describedby={describedBy || undefined}
            title={displayTitle}
            onClick={() => (isOpen ? closeMenu({ restoreFocus: true }) : openMenu())}
            onKeyDown={handleTriggerKeyDown}
            className={`flex w-full items-center justify-between gap-2 text-left outline-none transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
              triggerClassName ?? DEFAULT_TRIGGER_STYLING
            } ${error ? "border-red-500 focus:border-red-500 focus:ring-red-500/20" : ""} ${
              showInlineClear ? "pr-14" : ""
            }`}
          >
            <span
              className={`truncate ${
                selectedItem ? "text-foreground" : "text-foreground-muted"
              }`}
            >
              {displayLabel}
            </span>
            {!showInlineClear ? (
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-foreground-muted transition-transform duration-150 ${
                  isOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            ) : null}
          </button>

          {showInlineClear ? (
            <div className="absolute inset-y-0 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => commitValue(clearValue)}
                className="rounded p-1 text-foreground-muted transition hover:bg-background-alt hover:text-foreground"
                aria-label={clearLabel}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <ChevronDown
                className={`pointer-events-none h-4 w-4 text-foreground-muted transition-transform duration-150 ${
                  isOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </div>
          ) : null}
        </div>

        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-red-500">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-foreground-muted">
            {helperText}
          </p>
        ) : null}

        {isPortalReady && popoverContent ? createPortal(popoverContent, document.body) : null}
      </div>
    );
  }
);
