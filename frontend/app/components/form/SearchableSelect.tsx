"use client";

import { forwardRef, useMemo, useState } from "react";
import {
  BaseSearchableSelect,
  type BaseSearchableSelectProps,
  type BaseSelectItem,
} from "@/app/components/form/BaseSearchableSelect";
import {
  filterSearchableOptions,
  type SearchableSelectOption,
} from "@/lib/form/grouped-select";

export type { SearchableSelectOption } from "@/lib/form/grouped-select";

export type SearchableSelectProps = Omit<
  BaseSearchableSelectProps,
  | "items"
  | "allItems"
  | "selectedItem"
  | "searchQuery"
  | "onSearchQueryChange"
  | "showHierarchyPathInTrigger"
> & {
  options: readonly SearchableSelectOption[];
};

function toBaseSelectItem(option: SearchableSelectOption): BaseSelectItem {
  return {
    value: option.value,
    label: option.label,
    description: option.description,
    disabled: option.disabled,
    depth: 0,
    selectable: true,
  };
}

/**
 * Searchable single-select dropdown component matching form theme and keyboard accessibility conventions.
 */
export const SearchableSelect = forwardRef<HTMLButtonElement, SearchableSelectProps>(
  function SearchableSelect({ options, ...rest }, ref) {
    const [searchQuery, setSearchQuery] = useState("");

    const allItems = useMemo(() => options.map(toBaseSelectItem), [options]);

    const filteredItems = useMemo(
      () => filterSearchableOptions(options, searchQuery).map(toBaseSelectItem),
      [options, searchQuery]
    );

    return (
      <BaseSearchableSelect
        ref={ref}
        items={filteredItems}
        allItems={allItems}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        {...rest}
      />
    );
  }
);
