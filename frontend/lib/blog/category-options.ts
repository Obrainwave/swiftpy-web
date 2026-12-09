import {
  buildGroupedSelectTree,
  type GroupedSelectOption,
} from "@/lib/form/grouped-select";

export interface BlogCategorySelectItem {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  sort_order?: number;
}

/**
 * Build up to 3 levels of searchable grouped select options from flat blog category records.
 */
export function buildBlogCategorySelectOptions(
  categories: readonly BlogCategorySelectItem[],
  options?: {
    valueBy?: "id" | "slug";
    maxLevels?: number;
  }
): GroupedSelectOption[] {
  const valueBy = options?.valueBy ?? "id";

  return buildGroupedSelectTree(categories, {
    getId: (category) => category.id,
    getParentId: (category) => category.parent_id,
    getValue: (category) => (valueBy === "slug" ? category.slug : String(category.id)),
    getLabel: (category) => category.name,
    getKeywords: (category) => [category.slug],
    getSortOrder: (category) => category.sort_order ?? 0,
    maxLevels: options?.maxLevels ?? 3,
  });
}
