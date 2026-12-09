"use client";

import { forwardRef, useMemo, useState } from "react";
import {
  BaseSearchableSelect,
  type BaseSearchableSelectProps,
  type BaseSelectItem,
} from "@/app/components/form/BaseSearchableSelect";
import {
  MAX_GROUPED_SELECT_LEVELS,
  clampGroupedSelectLevels,
  filterGroupedSelectTree,
  flattenGroupedOptions,
  type FlattenedGroupedOption,
  type GroupedSelectLevel,
  type GroupedSelectOption,
} from "@/lib/form/grouped-select";

export {
  MAX_GROUPED_SELECT_LEVELS,
  buildGroupedSelectTree,
  type GroupedSelectLevel,
  type GroupedSelectOption,
} from "@/lib/form/grouped-select";

export type SearchableGroupedSelectProps = Omit<
  BaseSearchableSelectProps,
  "items" | "allItems" | "selectedItem" | "searchQuery" | "onSearchQueryChange"
> & {
  options: readonly GroupedSelectOption[];
  /** Maximum hierarchy depth displayed (1 to 3 levels). Defaults to 3. */
  maxLevels?: GroupedSelectLevel | number;
};

function toGroupedBaseSelectItem(row: FlattenedGroupedOption): BaseSelectItem {
  return {
    value: row.value,
    label: row.label,
    description: row.option.description,
    badge: row.option.badge,
    depth: row.depth,
    parentPathLabel: row.parentPathLabel,
    pathLabels: row.pathLabels,
    hasChildren: row.hasChildren,
    selectable: row.selectable,
    disabled: row.disabled,
  };
}

/**
 * Searchable hierarchical select dropdown supporting up to 3 nested category/group levels.
 */
export const SearchableGroupedSelect = forwardRef<
  HTMLButtonElement,
  SearchableGroupedSelectProps
>(function SearchableGroupedSelect(
  { options, maxLevels = MAX_GROUPED_SELECT_LEVELS, ...rest },
  ref
) {
  const [searchQuery, setSearchQuery] = useState("");
  const clampedLevels = clampGroupedSelectLevels(maxLevels);

  const allItems = useMemo(
    () => flattenGroupedOptions(options, clampedLevels).map(toGroupedBaseSelectItem),
    [clampedLevels, options]
  );

  const filteredItems = useMemo(() => {
    const filteredTree = filterGroupedSelectTree(options, searchQuery);
    return flattenGroupedOptions(filteredTree, clampedLevels).map(toGroupedBaseSelectItem);
  }, [clampedLevels, options, searchQuery]);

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
});
